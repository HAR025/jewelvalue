/* ==========================================================================
   JewelValue — Unified Core Engine (State, Live Rates, Cart, Chrome & Animations)
   ========================================================================== */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'jv_platform_state_v2';
  const LEGACY_PORTFOLIO_KEY = 'jv_share_portfolio';

  function getInitials(name) {
    const parts = String(name || 'AM').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return String(name || 'AM').substring(0, 2).toUpperCase();
  }

  function createDefaultState() {
    let legacyGold = 14.850;
    let legacySilver = 250.000;
    let legacyLedger = null;

    try {
      const oldRaw = localStorage.getItem(LEGACY_PORTFOLIO_KEY);
      if (oldRaw) {
        const old = JSON.parse(oldRaw);
        const g = old.holdings?.find(h => h.id === 'GOLD_24K');
        const s = old.holdings?.find(h => h.id === 'SILVER_999');
        if (g && typeof g.grams === 'number') legacyGold = g.grams;
        if (s && typeof s.grams === 'number') legacySilver = s.grams;
        if (Array.isArray(old.ledger) && old.ledger.length) legacyLedger = old.ledger;
      }
    } catch (e) {}

    return {
      profile: {
        name: 'Anand V. Mehta',
        email: 'anand.mehta@jewelvalue.com',
        phone: '+91 98250 12345',
        accountId: 'JV-8412-IN',
        lockerId: 'JV-8412-BRINKS',
        pan: 'ABCDE8412F',
        city: 'Rajkot, Gujarat',
        kycStatus: 'KYC Verified',
        twoFA: true,
        bankName: 'HDFC Bank — Institutional Wealth',
        bankAccount: '•••• •••• 4821',
        ifsc: 'HDFC0000124',
        upiId: 'anand.mehta@okhdfcbank',
        addresses: [
          {
            id: 'addr-1',
            label: 'Primary Residence',
            line: '402 Sovereign Residency, Kalawad Road, Rajkot, Gujarat — 360005',
            isDefault: true
          },
          {
            id: 'addr-2',
            label: 'Bullion Office',
            line: 'Suite 14, Palace Road Bullion Chambers, Rajkot, Gujarat — 360001',
            isDefault: false
          }
        ],
        sip: {
          enabled: true,
          monthlyINR: 15000,
          dayOfMonth: 5,
          nextDate: '05 Jan 2027',
          totalBonusGrams: 0.425
        },
        rateAlerts: [
          { id: 'al-1', metal: 'GOLD_24K', label: '24K Gold (10g)', condition: 'below', target: 150500, active: true, triggered: false },
          { id: 'al-2', metal: 'SILVER_999', label: '999 Silver (1kg)', condition: 'above', target: 208000, active: true, triggered: false }
        ]
      },
      cashBalance: 125000,
      holdings: [
        {
          id: 'GOLD_24K',
          name: 'GOLD 24K (999 Pure RTGS)',
          ticker: 'GOLD-24K',
          grams: legacyGold,
          avgBuyPricePerGram: 13250.00,
          type: 'gold'
        },
        {
          id: 'SILVER_999',
          name: 'SILVER 999 SILI RTGS',
          ticker: 'SILVER-999',
          grams: legacySilver,
          avgBuyPricePerGram: 185.00,
          type: 'silver'
        }
      ],
      ledger: legacyLedger || [
        {
          orderId: 'JV-ORD-91204',
          date: '2026-10-15 11:24',
          type: 'BUY',
          instrument: 'GOLD 24K (999 Pure)',
          grams: 10.000,
          rate: 13100.00,
          total: 131000.00,
          status: 'COMPLETED'
        },
        {
          orderId: 'JV-ORD-88412',
          date: '2026-10-01 09:30',
          type: 'SIP',
          instrument: 'GOLD 24K (Swarna SIP +3% Bonus)',
          grams: 4.850,
          rate: 13560.00,
          total: 65766.00,
          status: 'COMPLETED'
        },
        {
          orderId: 'JV-ORD-85190',
          date: '2026-09-18 16:15',
          type: 'BUY',
          instrument: 'SILVER 999 SILI',
          grams: 250.000,
          rate: 185.00,
          total: 46250.00,
          status: 'COMPLETED'
        }
      ],
      cart: [],
      deliveries: [
        {
          id: 'JV-DLV-7741',
          item: 'Swiss Minted 24K Gold Ingot (10g)',
          grams: 10.000,
          address: '402 Sovereign Residency, Kalawad Road, Rajkot — 360005',
          status: 'Delivered & Signed',
          eta: 'Delivered 16 Oct 2026',
          date: '2026-10-15'
        }
      ],
      inquiries: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = createDefaultState();
        return {
          ...def,
          ...parsed,
          profile: { ...def.profile, ...(parsed.profile || {}) }
        };
      }
    } catch (e) {}
    return createDefaultState();
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(LEGACY_PORTFOLIO_KEY, JSON.stringify({
        cashBalance: state.cashBalance,
        holdings: state.holdings,
        ledger: state.ledger
      }));
    } catch (e) {}
    notifyStateChange();
  }

  // ========================================================================
  // Live Rates Engine (Local Proxy when on localhost + Smart Tick Engine)
  // ========================================================================
  const baseRates = {
    success: true,
    source: 'National Bullion Benchmark (GOLD 999 IMP RTGS)',
    bullionRaw10g: 150700,
    withBillRate10g: 150700,
    withBillRateWithSpread10g: 151200,
    billGold24kRate10g: 151200,
    billGold24kRate1g: 15120.00,
    rate24k10gWithGST: 151200,
    rate24k1gWithGST: 15120.00,
    rate22k10gWithGST: 138600,
    rate22k1gWithGST: 13860.00,
    rate18k10gWithGST: 113400,
    rate18k1gWithGST: 11340.00,
    withoutBillOpen: true,
    withoutBillStatus: 'OPEN',
    withoutBillRate10g: 149350,
    withoutBillRateWithSpread10g: 149650,
    rateWithoutBill10g: 149650,
    rateWithoutBill1g: 14965.00,
    billSilverChorsaRate1kg: 202939,
    billSilverChorsaRate1g: 202.94,
    silver982ChorsaRaw1kg: 202439,
    silver982ChorsaRate1kg: 202939,
    silver982ChorsaRate1g: 202.94,
    billSilverSiliRate1kg: 206650,
    billSilverSiliRate1g: 206.65,
    silver999SiliRaw1kg: 206150,
    silver999SiliRate1kg: 206650,
    silver999SiliRate1g: 206.65,
    withoutBillSilverChorsaRaw1kg: 196543,
    withoutBillSilverChorsaRate1kg: 197043,
    withoutBillSilverChorsaRate1g: 197.04,
    withoutBillSilverSiliRaw1kg: 200146,
    withoutBillSilverSiliRate1kg: 200646,
    withoutBillSilverSiliRate1g: 200.65,
    billDifference10g: 1550,
    goldSpotUSD: 4165.48,
    goldSpotHigh: 4172.70,
    goldSpotLow: 4155.96,
    silverSpotUSD: 57.00,
    silverSpotHigh: 57.97,
    silverSpotLow: 56.87,
    usdInr: 94.969,
    usdInrHigh: 95.065,
    usdInrLow: 94.660,
    goldSilverRatio: 73.08,
    change24kPct: 1.42,
    changeSilverPct: 0.94,
    timestamp: new Date().toISOString()
  };

  let currentRates = { ...baseRates };
  let prevRates = { ...baseRates };

  // Build 24-point intraday history for charts
  const rateHistory = [];
  (function seedHistory() {
    let g = 150680;
    let s = 205900;
    let xau = 4152.00;
    let fx = 94.91;
    const now = Date.now();
    for (let i = 23; i >= 0; i--) {
      const t = new Date(now - i * 150000);
      g = Math.round(g + (Math.random() - 0.45) * 90);
      s = Math.round(s + (Math.random() - 0.45) * 180);
      xau = +(xau + (Math.random() - 0.46) * 2.4).toFixed(2);
      fx = +(fx + (Math.random() - 0.48) * 0.018).toFixed(3);
      rateHistory.push({
        label: t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        gold24k10g: i === 0 ? 151200 : g,
        silver999_1kg: i === 0 ? 206650 : s,
        goldSpotUSD: i === 0 ? 4165.48 : xau,
        usdInr: i === 0 ? 94.969 : fx
      });
    }
  })();

  const rateListeners = new Set();
  const stateListeners = new Set();

  function notifyRates() {
    rateListeners.forEach(fn => {
      try { fn(currentRates, prevRates); } catch (e) {}
    });
    checkRateAlerts();
  }

  function notifyStateChange() {
    updateChromeBadges();
    stateListeners.forEach(fn => {
      try { fn(state); } catch (e) {}
    });
  }

  function checkRateAlerts() {
    if (!state.profile || !Array.isArray(state.profile.rateAlerts)) return;
    let changed = false;
    state.profile.rateAlerts.forEach(al => {
      if (!al.active || al.triggered) return;
      const val = al.metal === 'GOLD_24K' ? currentRates.billGold24kRate10g : currentRates.billSilverSiliRate1kg;
      const hit = al.condition === 'below' ? val <= al.target : val >= al.target;
      if (hit) {
        al.triggered = true;
        changed = true;
        showToast(`🔔 Rate Alert: ${al.label} reached ${formatINR(val)}!`, 'success');
      }
    });
    if (changed) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    }
  }

  function stepSimulatedRates() {
    prevRates = { ...currentRates };
    // Gentle realistic bullion market oscillation around benchmark
    const spotDelta = (Math.random() - 0.49) * 1.15;
    const silverSpotDelta = (Math.random() - 0.49) * 0.05;
    const fxDelta = (Math.random() - 0.5) * 0.008;

    const newSpot = Math.max(4135, Math.min(4195, +(currentRates.goldSpotUSD + spotDelta).toFixed(2)));
    const newSilverSpot = Math.max(56.10, Math.min(58.40, +(currentRates.silverSpotUSD + silverSpotDelta).toFixed(2)));
    const newFx = Math.max(94.60, Math.min(95.30, +(currentRates.usdInr + fxDelta).toFixed(3)));

    const tickStep = Math.round((Math.random() - 0.48) * 30);
    const raw10g = Math.max(149900, Math.min(152100, currentRates.withBillRate10g + tickStep));
    const bill10g = raw10g + 500;
    const g1 = +(bill10g / 10).toFixed(2);

    const rawWithout10g = raw10g - 1350;
    const withoutBill10g = rawWithout10g + 300;
    const g1Without = +(withoutBill10g / 10).toFixed(2);

    const silverStep = Math.round((Math.random() - 0.48) * 70);
    const siliRaw = Math.max(204200, Math.min(208800, currentRates.silver999SiliRaw1kg + silverStep));
    const siliBill = siliRaw + 500;
    const chorsaRaw = Math.round(siliRaw * 0.982);
    const chorsaBill = chorsaRaw + 500;

    const withoutSiliRaw = Math.round(siliRaw / 1.03);
    const withoutSili = withoutSiliRaw + 500;
    const withoutChorsaRaw = Math.round(chorsaRaw / 1.03);
    const withoutChorsa = withoutChorsaRaw + 500;

    currentRates = {
      ...currentRates,
      source: 'Live Bullion Market Feed (999 Imp RTGS)',
      goldSpotUSD: newSpot,
      goldSpotHigh: Math.max(currentRates.goldSpotHigh, newSpot),
      goldSpotLow: Math.min(currentRates.goldSpotLow, newSpot),
      silverSpotUSD: newSilverSpot,
      silverSpotHigh: Math.max(currentRates.silverSpotHigh, newSilverSpot),
      silverSpotLow: Math.min(currentRates.silverSpotLow, newSilverSpot),
      usdInr: newFx,
      usdInrHigh: Math.max(currentRates.usdInrHigh, newFx),
      usdInrLow: Math.min(currentRates.usdInrLow, newFx),
      goldSilverRatio: +(newSpot / newSilverSpot).toFixed(2),
      bullionRaw10g: raw10g,
      withBillRate10g: raw10g,
      withBillRateWithSpread10g: bill10g,
      billGold24kRate10g: bill10g,
      billGold24kRate1g: g1,
      rate24k10gWithGST: bill10g,
      rate24k1gWithGST: g1,
      rate22k1gWithGST: +(g1 * (22 / 24)).toFixed(2),
      rate22k10gWithGST: Math.round(g1 * (22 / 24) * 10),
      rate18k1gWithGST: +(g1 * (18 / 24)).toFixed(2),
      rate18k10gWithGST: Math.round(g1 * (18 / 24) * 10),
      withoutBillRate10g: rawWithout10g,
      withoutBillRateWithSpread10g: withoutBill10g,
      rateWithoutBill10g: withoutBill10g,
      rateWithoutBill1g: g1Without,
      billDifference10g: bill10g - withoutBill10g,
      silver999SiliRaw1kg: siliRaw,
      silver999SiliRate1kg: siliBill,
      billSilverSiliRate1kg: siliBill,
      silver999SiliRate1g: +(siliBill / 1000).toFixed(2),
      billSilverSiliRate1g: +(siliBill / 1000).toFixed(2),
      silver982ChorsaRaw1kg: chorsaRaw,
      silver982ChorsaRate1kg: chorsaBill,
      billSilverChorsaRate1kg: chorsaBill,
      silver982ChorsaRate1g: +(chorsaBill / 1000).toFixed(2),
      billSilverChorsaRate1g: +(chorsaBill / 1000).toFixed(2),
      withoutBillSilverSiliRaw1kg: withoutSiliRaw,
      withoutBillSilverSiliRate1kg: withoutSili,
      withoutBillSilverSiliRate1g: +(withoutSili / 1000).toFixed(2),
      withoutBillSilverChorsaRaw1kg: withoutChorsaRaw,
      withoutBillSilverChorsaRate1kg: withoutChorsa,
      withoutBillSilverChorsaRate1g: +(withoutChorsa / 1000).toFixed(2),
      change24kPct: +(((bill10g - 149100) / 149100) * 100).toFixed(2),
      changeSilverPct: +(((siliBill - 204700) / 204700) * 100).toFixed(2),
      timestamp: new Date().toISOString()
    };

    rateHistory.push({
      label: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      gold24k10g: bill10g,
      silver999_1kg: siliBill,
      goldSpotUSD: newSpot,
      usdInr: newFx
    });
    if (rateHistory.length > 30) rateHistory.shift();

    notifyRates();
  }

  let isLocalBackend = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') && location.port === '3000';

  async function refreshRates(isManual = false) {
    if (isLocalBackend) {
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 1400);
        const res = await fetch('/api/live-rates', { cache: 'no-store', signal: controller.signal });
        clearTimeout(t);
        if (res.ok) {
          const json = await res.json();
          if (json && json.success && json.billGold24kRate1g > 0) {
            prevRates = { ...currentRates };
            currentRates = { ...currentRates, ...json };
            rateHistory.push({
              label: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              gold24k10g: currentRates.billGold24kRate10g,
              silver999_1kg: currentRates.billSilverSiliRate1kg,
              goldSpotUSD: currentRates.goldSpotUSD,
              usdInr: currentRates.usdInr
            });
            if (rateHistory.length > 30) rateHistory.shift();
            notifyRates();
            if (isManual) showToast(`Live Bullion Synced: 24K ₹${Math.round(currentRates.billGold24kRate10g).toLocaleString('en-IN')}/10g`, 'success');
            return;
          }
        }
      } catch (e) {
        isLocalBackend = false; // Switch cleanly to client-side stream if server isn't responding
      }
    }

    stepSimulatedRates();
    if (isManual) {
      showToast(`Live Market Refreshed: 24K ₹${Math.round(currentRates.billGold24kRate10g).toLocaleString('en-IN')}/10g`, 'success');
    }
  }

  // ========================================================================
  // Formatting & Animation Helpers
  // ========================================================================
  function formatINR(val, decimals = 0) {
    if (val === undefined || val === null || isNaN(val)) return '₹0';
    return '₹' + Number(val).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatGrams(g) {
    return Number(g || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3
    }) + 'g';
  }

  function formatUSD(val) {
    return '$' + Number(val || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function flashUpdate(el, text, prevVal, nextVal) {
    if (!el) return;
    if (el.textContent !== text) {
      el.textContent = text;
      if (typeof prevVal === 'number' && typeof nextVal === 'number' && prevVal !== nextVal) {
        el.classList.remove('tick-up-flash', 'tick-down-flash');
        void el.offsetWidth;
        el.classList.add(nextVal > prevVal ? 'tick-up-flash' : 'tick-down-flash');
      }
    }
  }

  // ========================================================================
  // Toast Notifications
  // ========================================================================
  function showToast(msg, type = 'info') {
    let wrap = document.getElementById('jvToastWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'jvToastWrap';
      wrap.className = 'jv-toast-wrap';
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    toast.className = `jv-toast ${type}`;
    const icon = type === 'success' ? '✓' : type === 'error' ? '⚠' : '✦';
    toast.innerHTML = `<span style="font-size:15px; color:${type === 'success' ? '#34D399' : type === 'error' ? '#FB7185' : '#FBBF24'};">${icon}</span><span>${msg}</span>`;
    wrap.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(12px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3600);
  }

  // ========================================================================
  // Portfolio, Wallet & Bag Transactions
  // ========================================================================
  function nowStamp() {
    const d = new Date();
    return d.toISOString().replace('T', ' ').substring(0, 16);
  }

  function getGoldHolding() {
    return state.holdings.find(h => h.id === 'GOLD_24K') || { id: 'GOLD_24K', grams: 0, avgBuyPricePerGram: 15120 };
  }

  function getSilverHolding() {
    return state.holdings.find(h => h.id === 'SILVER_999') || { id: 'SILVER_999', grams: 0, avgBuyPricePerGram: 206.65 };
  }

  function buyBullion(metalId, grams, customLabel, customRatePerG, txType = 'BUY') {
    const qty = Number(grams);
    if (!qty || qty <= 0) return { ok: false, error: 'Enter a valid quantity greater than 0.' };

    let holding = state.holdings.find(h => h.id === metalId);
    if (!holding) {
      holding = {
        id: metalId,
        name: metalId === 'SILVER_999' ? 'SILVER 999 SILI RTGS' : 'GOLD 24K (999 Pure RTGS)',
        ticker: metalId === 'SILVER_999' ? 'SILVER-999' : 'GOLD-24K',
        grams: 0,
        avgBuyPricePerGram: 0,
        type: metalId === 'SILVER_999' ? 'silver' : 'gold'
      };
      state.holdings.push(holding);
    }

    const rate = customRatePerG || (metalId === 'SILVER_999' ? currentRates.billSilverSiliRate1g : currentRates.billGold24kRate1g);
    const total = qty * rate;
    const oldCost = holding.grams * holding.avgBuyPricePerGram;
    const newGrams = holding.grams + qty;
    holding.grams = +newGrams.toFixed(4);
    holding.avgBuyPricePerGram = +((oldCost + total) / newGrams).toFixed(2);

    const orderId = 'JV-ORD-' + Math.floor(10000 + Math.random() * 90000);
    const entry = {
      orderId,
      date: nowStamp(),
      type: txType,
      instrument: customLabel || holding.name,
      grams: +qty.toFixed(3),
      rate: +rate.toFixed(2),
      total: Math.round(total),
      status: 'COMPLETED'
    };
    state.ledger.push(entry);
    saveState();
    return { ok: true, entry };
  }

  function sellBullion(metalId, grams) {
    const qty = Number(grams);
    const holding = state.holdings.find(h => h.id === metalId);
    if (!holding || !qty || qty <= 0) return { ok: false, error: 'Invalid sell quantity.' };
    if (holding.grams < qty) {
      return { ok: false, error: `Insufficient holdings. Available: ${formatGrams(holding.grams)}` };
    }

    const rate = metalId === 'SILVER_999' ? currentRates.billSilverSiliRate1g : currentRates.billGold24kRate1g;
    const total = Math.round(qty * rate);
    holding.grams = +(holding.grams - qty).toFixed(4);
    state.cashBalance = Math.round((state.cashBalance || 0) + total);

    const orderId = 'JV-ORD-' + Math.floor(10000 + Math.random() * 90000);
    const entry = {
      orderId,
      date: nowStamp(),
      type: 'SELL',
      instrument: holding.name,
      grams: +qty.toFixed(3),
      rate: +rate.toFixed(2),
      total,
      status: 'COMPLETED'
    };
    state.ledger.push(entry);
    saveState();
    return { ok: true, entry };
  }

  function requestDelivery(grams, address, itemLabel) {
    const qty = Number(grams);
    const gold = getGoldHolding();
    if (!qty || qty <= 0 || qty > gold.grams) {
      return { ok: false, error: `Invalid quantity. Available vault gold: ${formatGrams(gold.grams)}` };
    }
    if (!address || !address.trim()) {
      return { ok: false, error: 'Please provide a valid delivery address.' };
    }

    gold.grams = +(gold.grams - qty).toFixed(4);
    const dlvId = 'JV-DLV-' + Math.floor(1000 + Math.random() * 9000);
    const orderId = 'JV-ORD-' + Math.floor(10000 + Math.random() * 90000);
    const rate = currentRates.billGold24kRate1g;

    state.deliveries.unshift({
      id: dlvId,
      item: itemLabel || `Swiss Minted 24K Bullion (${qty.toFixed(3)}g)`,
      grams: +qty.toFixed(3),
      address: address.trim(),
      status: 'Armored Transit Scheduled',
      eta: '24–48 Hours (Brink\'s India)',
      date: nowStamp().split(' ')[0]
    });

    state.ledger.push({
      orderId,
      date: nowStamp(),
      type: 'DELIVERY',
      instrument: `Physical Dispatch • ${dlvId}`,
      grams: +qty.toFixed(3),
      rate: +rate.toFixed(2),
      total: Math.round(qty * rate),
      status: 'DISPATCHED'
    });

    saveState();
    return { ok: true, dlvId, orderId };
  }

  // Bag / Cart Functions
  function addToBag(item) {
    if (!item || !item.id) return;
    const existing = state.cart.find(c => c.id === item.id);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        id: item.id,
        name: item.name,
        metal: item.metal || 'gold',
        purity: item.purity || (item.metal === 'silver' ? '999 Silver' : '24K Pure Gold'),
        weight: Number(item.weight || 10),
        making: Number(item.making || 0),
        img: item.img || 'https://images.unsplash.com/photo-1611591475819-79b8b73ff2f9?auto=format&fit=crop&w=400&q=80',
        qty: 1
      });
    }
    saveState();
    const badge = document.getElementById('jvBagBadge');
    if (badge) {
      badge.classList.remove('bump');
      void badge.offsetWidth;
      badge.classList.add('bump');
    }
    renderBagDrawer();
    showToast(`Added "${item.name}" to your Jewellery Bag`, 'success');
  }

  function updateBagQty(id, delta) {
    const idx = state.cart.findIndex(c => c.id === id);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    saveState();
    renderBagDrawer();
  }

  function getBagTotals() {
    let totalINR = 0;
    let totalWeightG = 0;
    let count = 0;
    state.cart.forEach(item => {
      const rate = item.metal === 'silver' ? currentRates.billSilverSiliRate1g : currentRates.billGold24kRate1g;
      const unitPrice = (item.weight * rate) + item.making;
      totalINR += unitPrice * item.qty;
      totalWeightG += item.weight * item.qty;
      count += item.qty;
    });
    const goldGramsNeeded = currentRates.billGold24kRate1g > 0 ? +(totalINR / currentRates.billGold24kRate1g).toFixed(3) : 0;
    return { totalINR, totalWeightG, count, goldGramsNeeded };
  }

  function checkoutBagCash() {
    if (!state.cart.length) return;
    const { totalINR, totalWeightG, count } = getBagTotals();
    const orderId = 'JV-JWL-' + Math.floor(10000 + Math.random() * 90000);
    const desc = state.cart.map(i => `${i.name} (x${i.qty})`).join(', ');
    const defaultAddr = (state.profile.addresses.find(a => a.isDefault) || state.profile.addresses[0] || {}).line || 'Registered Vault Address';

    state.ledger.push({
      orderId,
      date: nowStamp(),
      type: 'JEWELLERY',
      instrument: `${count} Item(s) • ${desc.substring(0, 42)}`,
      grams: +totalWeightG.toFixed(3),
      rate: currentRates.billGold24kRate1g,
      total: Math.round(totalINR),
      status: 'COMPLETED'
    });

    state.deliveries.unshift({
      id: 'JV-DLV-' + Math.floor(1000 + Math.random() * 9000),
      item: desc.substring(0, 56),
      grams: +totalWeightG.toFixed(3),
      address: defaultAddr,
      status: 'Hallmarking & Insured Dispatch',
      eta: '48 Hours (Brink\'s Insured)',
      date: nowStamp().split(' ')[0]
    });

    state.cart = [];
    saveState();
    renderBagDrawer();
    closeBagDrawer();
    showToast(`Order #${orderId} confirmed (${formatINR(totalINR)})! Insured delivery scheduled.`, 'success');
  }

  function checkoutBagWithGold() {
    if (!state.cart.length) return;
    const { totalINR, totalWeightG, count, goldGramsNeeded } = getBagTotals();
    const gold = getGoldHolding();
    if (gold.grams < goldGramsNeeded) {
      showToast(`Insufficient vault gold (${formatGrams(gold.grams)} available, need ${formatGrams(goldGramsNeeded)}).`, 'error');
      return;
    }

    gold.grams = +(gold.grams - goldGramsNeeded).toFixed(4);
    const orderId = 'JV-RDM-' + Math.floor(10000 + Math.random() * 90000);
    const desc = state.cart.map(i => `${i.name} (x${i.qty})`).join(', ');
    const defaultAddr = (state.profile.addresses.find(a => a.isDefault) || state.profile.addresses[0] || {}).line || 'Registered Vault Address';

    state.ledger.push({
      orderId,
      date: nowStamp(),
      type: 'JEWELLERY',
      instrument: `Vault Gold Redemption • ${count} Item(s)`,
      grams: +goldGramsNeeded.toFixed(3),
      rate: currentRates.billGold24kRate1g,
      total: Math.round(totalINR),
      status: 'COMPLETED'
    });

    state.deliveries.unshift({
      id: 'JV-DLV-' + Math.floor(1000 + Math.random() * 9000),
      item: `${desc.substring(0, 50)} (Vault Redeemed)`,
      grams: +totalWeightG.toFixed(3),
      address: defaultAddr,
      status: 'Vault Gold Settled • Preparing Dispatch',
      eta: '24–48 Hours (Brink\'s Insured)',
      date: nowStamp().split(' ')[0]
    });

    state.cart = [];
    saveState();
    renderBagDrawer();
    closeBagDrawer();
    showToast(`Redeemed ${formatGrams(goldGramsNeeded)} vault gold for your jewellery order!`, 'success');
  }

  // ========================================================================
  // Shared Chrome: Header, Mobile Drawer, Bag Drawer, Contract Modal, Footer
  // ========================================================================
  function navLinkHtml(href, label, key, activePage) {
    const cls = key === activePage ? 'active' : '';
    return `<li><a href="${href}" class="${cls}">${label}</a></li>`;
  }

  function mountChrome(activePage) {
    const goldGrams = getGoldHolding().grams;
    const bagCount = state.cart.reduce((s, c) => s + (c.qty || 1), 0);
    const initials = getInitials(state.profile.name);
    const firstName = String(state.profile.name || 'Investor').split(' ')[0];

    // 1. Header
    const headerHost = document.getElementById('jv-header-mount');
    if (headerHost) {
      headerHost.innerHTML = `
        <header class="jv-header" id="jvMainHeader">
          <div class="jv-header-inner">
            <a href="index.html" class="jv-brand">
              <div class="jv-brand-icon">❖</div>
              <span>JEWELVALUE</span>
            </a>

            <ul class="jv-nav-links">
              ${navLinkHtml('index.html', 'Home', 'home', activePage)}
              ${navLinkHtml('liverates.html', 'Live Rates', 'liverates', activePage)}
              ${navLinkHtml('portfolio.html', 'My Portfolio', 'portfolio', activePage)}
              ${navLinkHtml('jewellery.html', 'Jewellery', 'jewellery', activePage)}
              ${navLinkHtml('profile.html', 'Profile', 'profile', activePage)}
              ${navLinkHtml('contact.html', 'Contact', 'contact', activePage)}
            </ul>

            <div class="jv-header-actions">
              <a href="portfolio.html" class="jv-gold-pill" title="View Bullion Holdings & Portfolio">
                <span>🪙</span>
                <span style="font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase;">GOLD:</span>
                <strong id="jvHeaderGoldGrams" style="font-family: ui-monospace, monospace;">${goldGrams.toFixed(3)}g</strong>
              </a>

              <button type="button" class="jv-bag-btn" id="jvOpenBagBtn" title="Jewellery & Bullion Bag">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <path d="M16 10a4 4 0 0 1-8 0"></path>
                </svg>
                <span class="jv-bag-badge" id="jvBagBadge" style="display:${bagCount > 0 ? 'inline-flex' : 'none'};">${bagCount}</span>
              </button>

              <a href="profile.html" class="jv-profile-btn ${activePage === 'profile' ? 'active' : ''}" title="Investor Profile & Vault Settings">
                <span class="jv-avatar-mini" id="jvHeaderAvatar">${initials}</span>
                <span class="jv-profile-name-hide" id="jvHeaderFirstName">${firstName}</span>
              </a>

              <button type="button" class="jv-mobile-toggle" id="jvMobileMenuBtn" aria-label="Open Navigation Menu">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        </header>
        <div class="jv-header-spacer" id="jvHeaderSpacer"></div>
      `;
    }

    // 2. Footer
    const footerHost = document.getElementById('jv-footer-mount');
    if (footerHost) {
      footerHost.innerHTML = `
        <footer class="jv-footer">
          <div class="jv-footer-main">
            <div>
              <div class="jv-footer-brand">
                <span style="display:inline-flex;width:30px;height:30px;border-radius:8px;background:rgba(251,191,36,0.15);border:1px solid rgba(251,191,36,0.4);align-items:center;justify-content:center;color:#FBBF24;font-size:15px;">❖</span>
                <span>JEWELVALUE</span>
              </div>
              <p class="jv-footer-desc">
                India's institutional digital bullion & haute joaillerie platform. Live wholesale RTGS pricing, 100% BIS HUID hallmarked craft, and Lloyd's insured Brink's vault custody.
              </p>
              <div class="jv-footer-badges">
                <span class="jv-footer-badge">✓ BIS 916 / 999 HUID</span>
                <span class="jv-footer-badge">🛡️ Brink's Vaulted</span>
                <span class="jv-footer-badge">⚡ Live RTGS Parity</span>
              </div>
            </div>

            <div class="jv-footer-col">
              <h4>Platform</h4>
              <ul class="jv-footer-links">
                <li><a href="index.html">Home Overview</a></li>
                <li><a href="liverates.html">Live Exchange Rates</a></li>
                <li><a href="portfolio.html">Portfolio Terminal</a></li>
                <li><a href="profile.html">Investor Profile & SIP</a></li>
                <li><a href="contact.html">Trade Desk & Support</a></li>
              </ul>
            </div>

            <div class="jv-footer-col">
              <h4>Collections</h4>
              <ul class="jv-footer-links">
                <li><a href="jewellery.html">All Collections</a></li>
                <li><a href="jewellery-detail.html?collection=royal-heritage">Royal Heritage 24K</a></li>
                <li><a href="jewellery-detail.html?collection=bridal-couture">Bridal Couture</a></li>
                <li><a href="jewellery-detail.html?collection=pure-silver">999 Pure Silver</a></li>
                <li><a href="jewellery-detail.html?collection=swiss-minted">Swiss Minted Bullion</a></li>
              </ul>
            </div>

            <div class="jv-footer-col">
              <h4>Bullion Trade Desk</h4>
              <ul class="jv-footer-links" style="color:#94A3B8; font-size:12.5px;">
                <li>📍 Palace Road, Bullion Square, Rajkot — 360001</li>
                <li>📞 Desk: <a href="tel:+912812468899" style="color:#F8FAFC;">+91 (0281) 246 8899</a></li>
                <li>💬 WhatsApp: <a href="https://wa.me/919898012345" target="_blank" style="color:#34D399;">+91 98980 12345</a></li>
                <li>✉️ <a href="mailto:trade@jewelvalue.com" style="color:#F8FAFC;">trade@jewelvalue.com</a></li>
                <li style="color:#64748B; font-size:11.5px; margin-top:4px;">Mon–Fri: 10 AM – 9 PM • Sat: 10 AM – 6 PM IST</li>
              </ul>
            </div>
          </div>

          <div class="jv-footer-bottom">
            <div class="jv-footer-bottom-inner">
              <div>© 2026 JewelValue Bullion & Haute Joaillerie. All rights reserved.</div>
              <div>Locker Custody: Brink's India • Underwritten by Lloyd's of London • Currency: INR (₹)</div>
            </div>
          </div>
        </footer>
      `;
    }

    // 3. Mobile Drawer, Bag Drawer & Contract Note Modal (once per page)
    if (!document.getElementById('jvMobileDrawer')) {
      const overlayRoot = document.createElement('div');
      overlayRoot.innerHTML = `
        <!-- Mobile Navigation Drawer -->
        <div class="jv-mobile-drawer" id="jvMobileDrawer">
          <div class="jv-mobile-panel">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid var(--surface-border);">
                <div class="jv-brand" style="font-size:17px;">
                  <div class="jv-brand-icon" style="width:28px;height:28px;font-size:13px;">❖</div>
                  <span>JEWELVALUE</span>
                </div>
                <button type="button" id="jvCloseMobileBtn" style="background:none;border:none;font-size:24px;cursor:pointer;color:var(--text-muted);">&times;</button>
              </div>
              <ul class="jv-mobile-nav-list">
                <li><a href="index.html" class="${activePage === 'home' ? 'active' : ''}"><span>Home</span><span>→</span></a></li>
                <li><a href="liverates.html" class="${activePage === 'liverates' ? 'active' : ''}"><span>Live Rates</span><span>→</span></a></li>
                <li><a href="portfolio.html" class="${activePage === 'portfolio' ? 'active' : ''}"><span>My Portfolio</span><span>→</span></a></li>
                <li><a href="jewellery.html" class="${activePage === 'jewellery' ? 'active' : ''}"><span>Jewellery</span><span>→</span></a></li>
                <li><a href="profile.html" class="${activePage === 'profile' ? 'active' : ''}"><span>Investor Profile & SIP</span><span>→</span></a></li>
                <li><a href="contact.html" class="${activePage === 'contact' ? 'active' : ''}"><span>Contact Desk</span><span>→</span></a></li>
              </ul>
            </div>
            <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:14px;">
              <div style="font-size:11px;font-weight:700;color:#92400E;text-transform:uppercase;">Brink's Vault Balance</div>
              <div id="jvMobileGoldVal" style="font-size:18px;font-weight:800;color:#0F172A;margin-top:2px;">${goldGrams.toFixed(3)}g 24K Gold</div>
              <div style="font-size:12px;color:#64748B;margin-top:2px;">Account: ${state.profile.accountId}</div>
            </div>
          </div>
        </div>

        <!-- Slide-Over Bag Drawer -->
        <div class="jv-drawer-backdrop" id="jvBagBackdrop">
          <aside class="jv-bag-drawer">
            <div class="jv-bag-header">
              <div>
                <h3 style="font-size:17px;font-weight:800;color:var(--text-main);">Jewellery & Bullion Bag</h3>
                <div style="font-size:12px;color:var(--text-muted);">Live-calibrated pricing • Brink's Insured</div>
              </div>
              <button type="button" id="jvCloseBagBtn" style="background:none;border:none;font-size:24px;cursor:pointer;color:var(--text-muted);">&times;</button>
            </div>
            <div class="jv-bag-body" id="jvBagItemsBody"></div>
            <div class="jv-bag-footer" id="jvBagFooter"></div>
          </aside>
        </div>

        <!-- Contract Note Modal -->
        <div class="jv-modal-overlay" id="jvContractModal">
          <div class="jv-modal-card">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--surface-border);padding-bottom:12px;margin-bottom:14px;">
              <div>
                <div style="font-size:11px;font-weight:800;color:var(--gold-dark);text-transform:uppercase;letter-spacing:0.08em;">Official Tax & Bullion Invoice</div>
                <h3 style="font-size:18px;font-weight:800;" id="jvCnOrderId">#JV-ORD-00000</h3>
              </div>
              <button type="button" onclick="JV.closeContractNote()" style="background:none;border:none;font-size:24px;cursor:pointer;color:var(--text-muted);">&times;</button>
            </div>
            <div id="jvCnBody"></div>
          </div>
        </div>
      `;
      document.body.appendChild(overlayRoot);
    }

    // Bind chrome interactions
    document.getElementById('jvMobileMenuBtn')?.addEventListener('click', () => {
      document.getElementById('jvMobileDrawer')?.classList.add('open');
    });
    document.getElementById('jvCloseMobileBtn')?.addEventListener('click', () => {
      document.getElementById('jvMobileDrawer')?.classList.remove('open');
    });
    document.getElementById('jvMobileDrawer')?.addEventListener('click', (e) => {
      if (e.target.id === 'jvMobileDrawer') e.target.classList.remove('open');
    });

    document.getElementById('jvOpenBagBtn')?.addEventListener('click', openBagDrawer);
    document.getElementById('jvCloseBagBtn')?.addEventListener('click', closeBagDrawer);
    document.getElementById('jvBagBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'jvBagBackdrop') closeBagDrawer();
    });
    document.getElementById('jvContractModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'jvContractModal') closeContractNote();
    });

    function syncHeaderHeight() {
      const hdr = document.getElementById('jvMainHeader');
      const spc = document.getElementById('jvHeaderSpacer');
      if (hdr && spc) {
        spc.style.height = hdr.offsetHeight + 'px';
      }
    }
    syncHeaderHeight();
    window.addEventListener('resize', syncHeaderHeight, { passive: true });

    window.addEventListener('scroll', () => {
      const hdr = document.getElementById('jvMainHeader');
      if (hdr) hdr.classList.toggle('scrolled', window.scrollY > 12);
    }, { passive: true });

    renderBagDrawer();
    initScrollReveal();
  }

  function updateChromeBadges() {
    const goldGrams = getGoldHolding().grams;
    const bagCount = state.cart.reduce((s, c) => s + (c.qty || 1), 0);

    const gEl = document.getElementById('jvHeaderGoldGrams');
    if (gEl) gEl.textContent = goldGrams.toFixed(3) + 'g';

    const mEl = document.getElementById('jvMobileGoldVal');
    if (mEl) mEl.textContent = `${goldGrams.toFixed(3)}g 24K Gold`;

    const legacyPill = document.getElementById('plainHeaderGrams');
    if (legacyPill) legacyPill.textContent = goldGrams.toFixed(3) + 'g';

    const badge = document.getElementById('jvBagBadge');
    if (badge) {
      badge.textContent = bagCount;
      badge.style.display = bagCount > 0 ? 'inline-flex' : 'none';
    }

    const av = document.getElementById('jvHeaderAvatar');
    const fn = document.getElementById('jvHeaderFirstName');
    if (av) av.textContent = getInitials(state.profile.name);
    if (fn) fn.textContent = String(state.profile.name || 'Investor').split(' ')[0];
  }

  function openBagDrawer() {
    renderBagDrawer();
    document.getElementById('jvBagBackdrop')?.classList.add('open');
  }

  function closeBagDrawer() {
    document.getElementById('jvBagBackdrop')?.classList.remove('open');
  }

  function renderBagDrawer() {
    const body = document.getElementById('jvBagItemsBody');
    const footer = document.getElementById('jvBagFooter');
    if (!body || !footer) return;

    if (!state.cart.length) {
      body.innerHTML = `
        <div style="text-align:center;padding:52px 16px;color:var(--text-muted);">
          <div style="font-size:38px;margin-bottom:10px;">🛍️</div>
          <div style="font-weight:700;color:var(--text-main);font-size:15px;">Your Jewellery Bag is Empty</div>
          <div style="font-size:13px;margin-top:6px;margin-bottom:18px;">Explore our 24K Swiss bullion bars and hallmarked heritage collections.</div>
          <a href="jewellery.html" style="display:inline-block;padding:10px 20px;background:var(--gold-dark);color:#FFF;border-radius:8px;font-weight:700;font-size:13px;">Browse Jewellery →</a>
        </div>
      `;
      footer.innerHTML = '';
      return;
    }

    body.innerHTML = state.cart.map(item => {
      const rate = item.metal === 'silver' ? currentRates.billSilverSiliRate1g : currentRates.billGold24kRate1g;
      const lineTotal = ((item.weight * rate) + item.making) * item.qty;
      return `
        <div class="jv-bag-item">
          <img src="${item.img}" alt="${item.name}">
          <div style="flex:1;min-width:0;">
            <div style="font-size:13.5px;font-weight:700;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.name}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${item.purity} • ${item.weight}g</div>
            <div style="font-size:13.5px;font-weight:800;color:var(--gold-dark);margin-top:4px;font-family:ui-monospace,monospace;">${formatINR(lineTotal)}</div>
          </div>
          <div class="jv-qty-ctrl">
            <button type="button" class="jv-qty-btn" onclick="JV.updateBagQty('${item.id}', -1)">−</button>
            <span style="font-size:12.5px;font-weight:800;min-width:18px;text-align:center;">${item.qty}</span>
            <button type="button" class="jv-qty-btn" onclick="JV.updateBagQty('${item.id}', 1)">+</button>
          </div>
        </div>
      `;
    }).join('');

    const { totalINR, totalWeightG, goldGramsNeeded } = getBagTotals();
    const availGold = getGoldHolding().grams;

    footer.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-muted);margin-bottom:6px;">
        <span>Total Weight (${state.cart.reduce((s,c)=>s+c.qty,0)} pcs)</span>
        <strong style="color:var(--text-main);">${totalWeightG.toFixed(3)}g</strong>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">
        <span>Vault Gold Equivalent (Avail: ${availGold.toFixed(3)}g)</span>
        <strong style="color:var(--emerald);">${goldGramsNeeded.toFixed(3)}g 24K</strong>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;padding-top:10px;border-top:1px solid var(--surface-border);margin-bottom:14px;">
        <span style="font-weight:700;font-size:14px;">Total Bill Amount</span>
        <strong style="font-size:21px;font-weight:800;color:var(--gold-dark);font-family:ui-monospace,monospace;">${formatINR(totalINR)}</strong>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <button type="button" onclick="JV.checkoutBagCash()" style="padding:11px;border:none;border-radius:8px;background:var(--text-main);color:#FFF;font-weight:700;font-size:12.5px;cursor:pointer;">Pay via UPI / RTGS</button>
        <button type="button" onclick="JV.checkoutBagWithGold()" style="padding:11px;border:none;border-radius:8px;background:var(--gold-dark);color:#FFF;font-weight:700;font-size:12.5px;cursor:pointer;">Pay with Vault Gold</button>
      </div>
    `;
  }

  function openContractNote(orderId) {
    const row = state.ledger.find(r => r.orderId === orderId);
    if (!row) return;
    const modal = document.getElementById('jvContractModal');
    const idEl = document.getElementById('jvCnOrderId');
    const bodyEl = document.getElementById('jvCnBody');
    if (!modal || !bodyEl) return;

    idEl.textContent = `#${row.orderId}`;
    const preGst = Math.round(row.total / 1.03);
    const gst = row.total - preGst;

    bodyEl.innerHTML = `
      <div style="background:#F8FAFC;border:1px solid var(--surface-border);border-radius:10px;padding:16px;margin-bottom:16px;font-size:13px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Investor Name</span>
          <strong>${state.profile.name} (${state.profile.accountId})</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Execution Timestamp</span>
          <strong>${row.date} IST</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Order Type</span>
          <strong style="color:var(--gold-dark);">${row.type} • ${row.status}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Instrument</span>
          <strong>${row.instrument}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Allocated Quantity</span>
          <strong style="font-family:ui-monospace,monospace;">${formatGrams(row.grams)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Settlement Price</span>
          <strong style="font-family:ui-monospace,monospace;">${formatINR(row.rate, 2)} / g</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">Net Metal Value (Pre-GST)</span>
          <span>${formatINR(preGst)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:var(--text-muted);">GST (3% Included)</span>
          <span>${formatINR(gst)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid var(--surface-border);font-size:16px;">
          <strong>Total Invoice Value</strong>
          <strong style="color:var(--gold-dark);">${formatINR(row.total)}</strong>
        </div>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:14px;">
        Custodian: Brink's India Security Services • Locker ${state.profile.lockerId} • BIS 999 HUID Verified
      </div>
      <div style="display:flex;gap:10px;">
        <button type="button" onclick="window.print()" style="flex:1;padding:10px;border:1px solid var(--surface-border);background:#FFF;border-radius:8px;font-weight:700;cursor:pointer;">🖨 Print Note</button>
        <button type="button" onclick="JV.closeContractNote()" style="flex:1;padding:10px;border:none;background:var(--text-main);color:#FFF;border-radius:8px;font-weight:700;cursor:pointer;">Close</button>
      </div>
    `;
    modal.classList.add('open');
  }

  function closeContractNote() {
    document.getElementById('jvContractModal')?.classList.remove('open');
  }

  // ========================================================================
  // Scroll Reveal Observer
  // ========================================================================
  function initScrollReveal() {
    const els = document.querySelectorAll('[data-reveal]');
    if (!els.length) return;

    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });

    els.forEach(el => observer.observe(el));
  }

  // ========================================================================
  // SVG Sparkline / Line Chart Helper
  // ========================================================================
  function renderLineChartSVG(svgEl, points, colorHex, gradId) {
    if (!svgEl || !points || points.length < 2) return;
    const width = 640;
    const height = 210;
    const padX = 14;
    const padY = 18;
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = (max - min) || 1;

    const coords = points.map((val, idx) => {
      const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
      const y = height - padY - ((val - min) / span) * (height - padY * 2);
      return [x, y];
    });

    const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;
    const last = coords[coords.length - 1];

    svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svgEl.innerHTML = `
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${colorHex}" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="${colorHex}" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <line x1="${padX}" y1="${padY}" x2="${width - padX}" y2="${padY}" stroke="#E2E8F0" stroke-dasharray="4 4" stroke-width="1"/>
      <line x1="${padX}" y1="${(height / 2).toFixed(0)}" x2="${width - padX}" y2="${(height / 2).toFixed(0)}" stroke="#E2E8F0" stroke-dasharray="4 4" stroke-width="1"/>
      <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="#E2E8F0" stroke-width="1"/>
      <path d="${areaPath}" fill="url(#${gradId})"></path>
      <path d="${linePath}" fill="none" stroke="${colorHex}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></path>
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="6" fill="${colorHex}" fill-opacity="0.22"></circle>
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5" fill="${colorHex}" stroke="#FFFFFF" stroke-width="1.5"></circle>
    `;
  }

  // Start automatic 2-second live ticker loop
  let tickerStarted = false;
  function startLiveTicker() {
    if (tickerStarted) return;
    tickerStarted = true;
    refreshRates(false);
    setInterval(() => refreshRates(false), 2000);
  }

  window.JV = {
    get state() { return state; },
    get rates() { return currentRates; },
    get prevRates() { return prevRates; },
    get rateHistory() { return rateHistory; },
    saveState,
    resetState: function () {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_PORTFOLIO_KEY);
      state = createDefaultState();
      saveState();
      renderBagDrawer();
      showToast('Account & portfolio reset to default benchmark state.', 'info');
    },
    onRatesUpdate: function (fn) {
      rateListeners.add(fn);
      try { fn(currentRates, prevRates); } catch (e) {}
    },
    onStateUpdate: function (fn) {
      stateListeners.add(fn);
      try { fn(state); } catch (e) {}
    },
    refreshRates,
    startLiveTicker,
    mountChrome,
    showToast,
    formatINR,
    formatGrams,
    formatUSD,
    flashUpdate,
    getGoldHolding,
    getSilverHolding,
    buyBullion,
    sellBullion,
    requestDelivery,
    addToBag,
    updateBagQty,
    getBagTotals,
    openBagDrawer,
    closeBagDrawer,
    checkoutBagCash,
    checkoutBagWithGold,
    openContractNote,
    closeContractNote,
    initScrollReveal,
    renderLineChartSVG
  };
})(window);
