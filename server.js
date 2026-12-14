const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const BANSHREE_URL = 'https://bcast.banshreebullion.com:7768/VOTSBroadcastStreaming/Services/xml/GetLiveRateByTemplateID/banshree';

// In-memory cache for Banshree rates
let cachedRates = null;
let lastFetchTime = 0;

function fetchBanshreeStream() {
  return new Promise((resolve, reject) => {
    const req = https.get(BANSHREE_URL, { rejectUnauthorized: false, timeout: 4000 }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout fetching Banshree rates'));
    });
  });
}

async function getParsedBanshreeRates() {
  const now = Date.now();
  // Cache for 3 seconds to avoid hammering upstream
  if (cachedRates && (now - lastFetchTime) < 3000) {
    return cachedRates;
  }

  try {
    const rawText = await fetchBanshreeStream();
    const lines = rawText.split(/\r?\n/);

    let impRtgsRate = null;        // With Bill (RTGS)
    let impRetailRate = null;      // Without Bill (Retail / Cash)
    let localRtgsRate = null;      // Local With Bill
    let localRetailRate = null;    // Local Without Bill
    let goldCosting = null;        // Base Landed Costing
    let chorsaSilverRate = null;   // SILVER 98.2 CHORSA
    let siliSilverRate = null;     // SILVER 999 SILI
    let spotUSD = 4165.48, spotHigh = 4172.70, spotLow = 4155.96;
    let silverUSD = 57.00, silverHigh = 57.97, silverLow = 56.87;
    let usdInr = 94.969, inrHigh = 95.065, inrLow = 94.660;

    for (const line of lines) {
      const cols = line.split('\t');
      if (cols.length < 5) continue;
      const itemName = cols[2];

      if (itemName && itemName.includes('GOLD 999 IMP RTGS')) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[5]);
        if (parsed > 0) impRtgsRate = parsed;
      } else if (itemName && itemName.includes('GOLD 999 IMP RETAIL')) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[5]);
        if (parsed > 0) impRetailRate = parsed;
      } else if (itemName && itemName.includes('GOLD 999 LOCAL RTGS')) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[5]);
        if (parsed > 0) localRtgsRate = parsed;
      } else if (itemName && itemName.includes('GOLD 999 LOCAL RETAIL')) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[5]);
        if (parsed > 0) localRetailRate = parsed;
      } else if (itemName && (itemName.includes('CHORSA') || itemName.includes('98.2'))) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[5]);
        if (parsed > 0) chorsaSilverRate = parsed;
      } else if (itemName && (itemName.includes('SILI') || (itemName.includes('SILVER') && itemName.includes('999')))) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[5]);
        if (parsed > 0) siliSilverRate = parsed;
      } else if (itemName && itemName.includes('GOLD COSTING')) {
        const parsed = parseFloat(cols[4]) || parseFloat(cols[3]);
        if (parsed > 0) goldCosting = parsed;
      } else if (itemName && itemName.includes('GOLD SPOT')) {
        const s = parseFloat(cols[3]) || parseFloat(cols[4]);
        if (s > 0) spotUSD = s;
        if (parseFloat(cols[5]) > 0) spotHigh = parseFloat(cols[5]);
        if (parseFloat(cols[6]) > 0) spotLow = parseFloat(cols[6]);
      } else if (itemName && itemName.includes('SILVER SPOT')) {
        const s = parseFloat(cols[3]) || parseFloat(cols[4]);
        if (s > 0) silverUSD = s;
        if (parseFloat(cols[5]) > 0) silverHigh = parseFloat(cols[5]);
        if (parseFloat(cols[6]) > 0) silverLow = parseFloat(cols[6]);
      } else if (itemName && itemName.includes('INR')) {
        const c = parseFloat(cols[3]) || parseFloat(cols[4]);
        if (c > 0) usdInr = c;
        if (parseFloat(cols[5]) > 0) inrHigh = parseFloat(cols[5]);
        if (parseFloat(cols[6]) > 0) inrLow = parseFloat(cols[6]);
      }
    }

    if (!impRtgsRate) {
      throw new Error('GOLD 999 IMP RTGS rate not found in stream');
    }

    // 1. Dynamic Gold With-Bill (RTGS) rate with +500 spread
    const rawWithBill10g = impRtgsRate;           // e.g. 150700 (With Bill / RTGS)
    const goldWithBillSpread = 500;
    const totalWithBillRate10g = rawWithBill10g + goldWithBillSpread; // e.g. 150700 + 500 = 151200
    const landedPerGram24k = +(totalWithBillRate10g / 10).toFixed(2); // 15120.00
    const landedPerGram22k = +(landedPerGram24k * (22 / 24)).toFixed(2); // 13860.00
    const landedPerGram18k = +(landedPerGram24k * (18 / 24)).toFixed(2); // 11340.00

    // 2. Dynamic Gold Without-Bill (Retail) rate with +300 spread
    const withoutBillOpen = Boolean(impRetailRate && impRetailRate > 0);
    const rawWithoutBill10g = impRetailRate || 149350; // e.g. 149350 (Without Bill / Retail)
    const goldWithoutBillSpread = 300;
    const totalWithoutBillRate10g = rawWithoutBill10g + goldWithoutBillSpread; // e.g. 149350 + 300 = 149650
    const landedPerGramWithoutBill = +(totalWithoutBillRate10g / 10).toFixed(2); // 14965.00

    // 3. Silver Billed RTGS (Silver 999 Sili & 98.2 Chorsa + 500 spread)
    const silverSpread = 500;
    const baseSilver999Landed1kg = siliSilverRate || Math.round(((silverUSD / 31.1035) * usdInr * 1000 * 1.15 * 1.03)); // approx 206150
    const silver999SiliRate1kg = baseSilver999Landed1kg + silverSpread; // 206150 + 500 = 206650
    const silver999SiliRate1g = +(silver999SiliRate1kg / 1000).toFixed(2); // 206.65

    const baseSilver982Landed1kg = chorsaSilverRate || Math.round(baseSilver999Landed1kg * 0.982); // approx 202439
    const silver982ChorsaRate1kg = baseSilver982Landed1kg + silverSpread; // 202439 + 500 = 202939
    const silver982ChorsaRate1g = +(silver982ChorsaRate1kg / 1000).toFixed(2); // 202.94

    // 4. Silver Without-Bill Rates (+ 500 spread)
    const baseWithoutBillSilver999_1kg = Math.round(baseSilver999Landed1kg / 1.03); // approx 200146
    const withoutBillSilverSiliRate1kg = baseWithoutBillSilver999_1kg + silverSpread; // 200146 + 500 = 200646
    const withoutBillSilverSiliRate1g = +(withoutBillSilverSiliRate1kg / 1000).toFixed(2); // 200.65

    const baseWithoutBillSilver982_1kg = Math.round(baseSilver982Landed1kg / 1.03); // approx 196543
    const withoutBillSilverChorsaRate1kg = baseWithoutBillSilver982_1kg + silverSpread; // 196543 + 500 = 197043
    const withoutBillSilverChorsaRate1g = +(withoutBillSilverChorsaRate1kg / 1000).toFixed(2); // 197.04

    const goldSilverRatio = +(spotUSD / silverUSD).toFixed(2);

    // Itemized internal tax breakdown (3% GST already included inside the bill rate)
    const pureMetal10g = +(totalWithBillRate10g / 1.03).toFixed(2); // 146796.12
    const gst10g = +(totalWithBillRate10g - pureMetal10g).toFixed(2); // 4403.88

    cachedRates = {
      success: true,
      source: 'National Bullion Stream (GOLD 999 IMP RTGS)',

      // 3 ALL-TIME MAIN BILL RATES
      mainRates: {
        gold24k: { name: 'GOLD 24K (999 Imp RTGS)', rate10g: totalWithBillRate10g, rate1g: landedPerGram24k },
        silverChorsa: { name: 'SILVER 98.2 CHORSA RTGS', rate1kg: silver982ChorsaRate1kg, rate1g: silver982ChorsaRate1g },
        silverSili: { name: 'SILVER 999 SILI RTGS', rate1kg: silver999SiliRate1kg, rate1g: silver999SiliRate1g }
      },
      billGold24kRate10g: totalWithBillRate10g,
      billGold24kRate1g: landedPerGram24k,
      billSilverChorsaRate1kg: silver982ChorsaRate1kg,
      billSilverChorsaRate1g: silver982ChorsaRate1g,
      billSilverSiliRate1kg: silver999SiliRate1kg,
      billSilverSiliRate1g: silver999SiliRate1g,

      // GOLD WITH-BILL (RTGS + 500)
      rawWithBill10g: rawWithBill10g,                 // 150700
      goldWithBillSpread: goldWithBillSpread,         // 500
      withBillRate10g: rawWithBill10g,                 // 150700
      withBillRateWithSpread10g: totalWithBillRate10g, // 151200
      rate24k10gWithGST: totalWithBillRate10g,        // 151200
      rate24k1gWithGST: landedPerGram24k,             // 15120.00
      rate22k10gWithGST: +(landedPerGram22k * 10).toFixed(2), // 138600
      rate22k1gWithGST: landedPerGram22k,             // 13860.00
      rate18k10gWithGST: +(landedPerGram18k * 10).toFixed(2), // 113400
      rate18k1gWithGST: landedPerGram18k,             // 11340.00

      // WITHOUT-BILL DYNAMIC RATES
      withoutBillOpen: withoutBillOpen,
      withoutBillStatus: withoutBillOpen ? 'OPEN' : 'CLOSED',
      rawWithoutBill10g: rawWithoutBill10g,           // 149350
      goldWithoutBillSpread: goldWithoutBillSpread,   // 300
      withoutBillRate10g: rawWithoutBill10g,           // 149350
      withoutBillRateWithSpread10g: totalWithoutBillRate10g, // 149650
      rateWithoutBill10g: totalWithoutBillRate10g,    // 149650
      rateWithoutBill1g: landedPerGramWithoutBill,    // 14965.00
      withoutBillGoldRate10g: totalWithoutBillRate10g,// 149650
      withoutBillGoldRate1g: landedPerGramWithoutBill,// 14965.00

      // Silver Without-Bill
      withoutBillSilverSpread: 500,
      withoutBillSilverSiliRaw1kg: baseWithoutBillSilver999_1kg, // 200146
      withoutBillSilverSiliRate1kg: withoutBillSilverSiliRate1kg, // 200646
      withoutBillSilverSiliRate1g: withoutBillSilverSiliRate1g, // 200.65
      withoutBillSilverChorsaRaw1kg: baseWithoutBillSilver982_1kg, // 196543
      withoutBillSilverChorsaRate1kg: withoutBillSilverChorsaRate1kg, // 197043
      withoutBillSilverChorsaRate1g: withoutBillSilverChorsaRate1g, // 197.04

      // Bill vs Without-Bill Difference
      billDifference10g: totalWithBillRate10g - totalWithoutBillRate10g, // 151200 - 149650 = 1550

      // SILVER BILLED RTGS (+ 500 SPREAD)
      silverSpread: silverSpread,                     // 500
      silver999SiliRaw1kg: baseSilver999Landed1kg,    // 206150
      silver999SiliRate1kg: silver999SiliRate1kg,     // 206650
      silver999SiliRate1g: silver999SiliRate1g,       // 206.65
      silver982ChorsaRaw1kg: baseSilver982Landed1kg,  // 202439
      silver982ChorsaRate1kg: silver982ChorsaRate1kg, // 202939
      silver982ChorsaRate1g: silver982ChorsaRate1g,   // 202.94

      // Legacy compatibility fields
      bullionRaw10g: rawWithBill10g,
      banshreeRaw10g: rawWithBill10g,
      spread: goldWithBillSpread,
      base10gWithSpread: totalWithBillRate10g,
      pureMetal10g: pureMetal10g,
      gstAmount10g: gst10g,
      silverLanded1g: silver999SiliRate1g,
      silverLanded1kg: silver999SiliRate1kg,

      // Global Spot & Currency Markets
      goldSpotUSD: spotUSD,
      goldSpotHigh: spotHigh,
      goldSpotLow: spotLow,
      silverSpotUSD: silverUSD,
      silverSpotHigh: silverHigh,
      silverSpotLow: silverLow,
      usdInr: usdInr,
      usdInrHigh: inrHigh,
      usdInrLow: inrLow,
      goldSilverRatio: goldSilverRatio,
      timestamp: new Date().toISOString()
    };
    lastFetchTime = now;
    return cachedRates;
  } catch (err) {
    if (cachedRates) return cachedRates;
    // Fallback baseline: Bill rate 150700 + 500 = 151200
    const fallbackBill10g = 151200;
    const fallbackPure10g = +(fallbackBill10g / 1.03).toFixed(2);
    return {
      success: true,
      source: 'National Bullion Stream (Fallback Bill Rate)',
      bullionRaw10g: 150700,
      banshreeRaw10g: 150700,
      spread: 500,
      base10gWithSpread: fallbackBill10g,
      rawWithBill10g: 150700,
      goldWithBillSpread: 500,
      withBillRate10g: 150700,
      withBillRateWithSpread10g: fallbackBill10g,
      rate24k10gWithGST: fallbackBill10g,
      rate24k1gWithGST: 15120.00,
      rate22k10gWithGST: 138600.00,
      rate22k1gWithGST: 13860.00,
      rate18k10gWithGST: 113400.00,
      rate18k1gWithGST: 11340.00,
      withoutBillOpen: true,
      withoutBillStatus: 'OPEN',
      // 3 Main All-Time Bill Rates
      billGold24kRate10g: fallbackBill10g,
      billGold24kRate1g: 15120.00,
      billSilverChorsaRate1kg: 202939,
      billSilverChorsaRate1g: 202.94,
      billSilverSiliRate1kg: 206650,
      billSilverSiliRate1g: 206.65,
      // Gold without bill
      rawWithoutBill10g: 149350,
      goldWithoutBillSpread: 300,
      withoutBillRate10g: 149350,
      withoutBillRateWithSpread10g: 149650,
      rateWithoutBill10g: 149650,
      rateWithoutBill1g: 14965.00,
      withoutBillGoldRate10g: 149650,
      withoutBillGoldRate1g: 14965.00,
      billDifference10g: 1550,
      // Silver without bill (+500)
      withoutBillSilverSpread: 500,
      withoutBillSilverSiliRaw1kg: 200146,
      withoutBillSilverSiliRate1kg: 200646,
      withoutBillSilverSiliRate1g: 200.65,
      withoutBillSilverChorsaRaw1kg: 196543,
      withoutBillSilverChorsaRate1kg: 197043,
      withoutBillSilverChorsaRate1g: 197.04,
      // Silver billed RTGS (+500)
      silverSpread: 500,
      silver999SiliRaw1kg: 206150,
      silver999SiliRate1kg: 206650,
      silver999SiliRate1g: 206.65,
      silver982ChorsaRaw1kg: 202439,
      silver982ChorsaRate1kg: 202939,
      silver982ChorsaRate1g: 202.94,
      silverLanded1kg: 206650,
      silverLanded1g: 206.65,
      pureMetal10g: fallbackPure10g,
      gstAmount10g: +(fallbackBill10g - fallbackPure10g).toFixed(2),
      goldSpotUSD: 4165.48,
      silverSpotUSD: 57.00,
      usdInr: 94.969,
      goldSilverRatio: 73.08,
      timestamp: new Date().toISOString()
    };
  }
}

// Continuous background polling every 1 second for ultra-fast, zero-latency serving
let isPolling = false;
async function pollUpstream() {
  if (isPolling) return;
  isPolling = true;
  try {
    await getParsedBanshreeRates();
  } catch (err) {
    // keep cached rates
  } finally {
    isPolling = false;
  }
}
pollUpstream();
setInterval(pollUpstream, 1000);

const server = http.createServer(async (req, res) => {
  const urlParts = req.url.split('?');
  const reqPath = urlParts[0];

  // API endpoint: Live wholesale bullion rates (instant in-memory response)
  if (reqPath === '/api/live-rates' || reqPath === '/api/bullion-rates' || reqPath === '/api/banshree-rates') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const data = cachedRates || await getParsedBanshreeRates();
      res.writeHead(200);
      res.end(JSON.stringify(data));
    } catch (e) {
      res.writeHead(500);
      res.end(JSON.stringify({ success: false, error: e.message }));
    }
    return;
  }

  // Static files server
  let filePath = path.join(__dirname, reqPath === '/' ? 'index.html' : reqPath);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    } else {
      const ext = path.extname(filePath);
      const types = {
        '.html': 'text/html',
        '.css': 'text/css',
        '.js': 'application/javascript',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.webp': 'image/webp'
      };
      res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
      res.end(data);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
