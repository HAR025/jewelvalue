// JewelValue — Live Gold Import Parity Engine (Formula: Spot / 31.1035 * USD_INR * 10 + 16.5% Duty)

document.addEventListener('DOMContentLoaded', () => {
  // App State
  let liveRates = { ...DATA.initialRates };
  let vault = { ...DATA.initialVault };
  let formula = { ...DATA.formulaState };
  let cart = [
    { ...DATA.products[0], quantity: 1 }
  ];

  // DOM Elements - Clean 24K, 22K, 18K Live Rate Cards
  const rate24k10gElem = document.getElementById('rate24k10g');
  const rate24kPerGramElem = document.getElementById('rate24kPerGram');
  const rate22k10gElem = document.getElementById('rate22k10g');
  const rate22kPerGramElem = document.getElementById('rate22kPerGram');
  const rate18k10gElem = document.getElementById('rate18k10g');
  const rate18kPerGramElem = document.getElementById('rate18kPerGram');
  const ratesLiveIndicatorElem = document.getElementById('ratesLiveIndicator');
  const refreshRatesBtn = document.getElementById('refreshRatesBtn');

  // DOM Elements - General
  const vaultPillGrams = document.getElementById('vaultPillGrams');
  const cartBadge = document.getElementById('cartBadge');
  const ratesStreamContainer = document.getElementById('ratesStreamContainer');
  const productsGrid = document.getElementById('productsGrid');

  // Calculator Elements
  const calcWeightSlider = document.getElementById('calcWeightSlider');
  const calcWeightValue = document.getElementById('calcWeightValue');
  const calcKaratSelector = document.getElementById('calcKaratSelector');
  const calcMakingSlider = document.getElementById('calcMakingSlider');
  const calcMakingValue = document.getElementById('calcMakingValue');
  const calcMetalValue = document.getElementById('calcMetalValue');
  const calcMakingCharges = document.getElementById('calcMakingCharges');
  const calcTaxValue = document.getElementById('calcTaxValue');
  const calcTotalValue = document.getElementById('calcTotalValue');
  const calcGramsEquivalent = document.getElementById('calcGramsEquivalent');

  // Modals
  const vaultModal = document.getElementById('vaultModal');
  const cartModal = document.getElementById('cartModal');
  const bookingModal = document.getElementById('bookingModal');
  const profileModal = document.getElementById('profileModal');
  const toastCapsule = document.getElementById('toastCapsule');
  const toastMessage = document.getElementById('toastMessage');

  // Currency Formatter — Exclusively in INR (₹)
  function formatMoney(amountINR, showDecimals = false) {
    if (showDecimals) {
      return '₹' + amountINR.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return '₹' + Math.round(amountINR).toLocaleString('en-IN');
  }

  // Toast Notification System
  function showToast(msg) {
    if (!toastMessage || !toastCapsule) return;
    toastMessage.textContent = msg;
    toastCapsule.classList.add('show');
    setTimeout(() => {
      toastCapsule.classList.remove('show');
    }, 4000);
  }

  // Dynamic 24h % change from market baseline
  function computeMarketChange(current10g) {
    const base10g = DATA.marketBaseline?.landed10g || 147550.00;
    const diff = current10g - base10g;
    const pct = (diff / base10g) * 100;
    return {
      percent: pct,
      formatted: (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%',
      isPositive: pct >= 0
    };
  }

  // Dynamic Master Formula: Real-time Wholesale Bullion Bill Rate (Rajkot GOLD 999 IMP RTGS + 500)
  function computeFormulaValues(spotUSD, usdInr, bullionData) {
    const bullionCfg = DATA.bullionFeedConfig || DATA.banshreeConfig;
    let landed10g, landedPerGram24k, inr10gBase, inrPerGramBase, usdPerGram;

    if (bullionCfg && bullionCfg.enabled) {
      const raw10g = (bullionData && (bullionData.bullionRaw10g || bullionData.banshreeRaw10g)) || bullionCfg.lastBullionRaw || 150700;
      const spread = bullionCfg.spread || 500;
      landed10g = raw10g + spread; // e.g. 150700 + 500 = 151200 (Wholesale RTGS is bill rate with GST already included)
      landedPerGram24k = +(landed10g / 10).toFixed(2); // 15120.00 / gram
      inr10gBase = +(landed10g / 1.03).toFixed(2); // Net pure metal pre-GST (146796.12)
      inrPerGramBase = +(inr10gBase / 10).toFixed(2);
      usdPerGram = (spotUSD || 4165.48) / DATA.formulaConfig.troyOunceGrams;
    } else {
      const troyGrams = DATA.formulaConfig.troyOunceGrams;
      const dutyRate = DATA.formulaConfig.importDutyPercent / 100;
      usdPerGram = (spotUSD || DATA.formulaState.goldSpotUSD) / troyGrams;
      inrPerGramBase = usdPerGram * (usdInr || DATA.formulaState.usdInrRate);
      inr10gBase = inrPerGramBase * 10;
      const duty10g = inr10gBase * dutyRate;
      landed10g = Math.round(inr10gBase + duty10g);
      landedPerGram24k = +(landed10g / 10).toFixed(2);
    }

    // Dynamic 24h market delta
    const delta = computeMarketChange(landed10g);

    formula = {
      goldSpotUSD: spotUSD || DATA.formulaState.goldSpotUSD,
      usdInrRate: usdInr || DATA.formulaState.usdInrRate,
      usdPerGram: usdPerGram,
      inrPerGramBase: inrPerGramBase,
      inr10gBase: inr10gBase,
      landed10g: landed10g,
      landedPerGram24k: landedPerGram24k,
      delta: delta,
      source: 'National Bullion Live'
    };

    // Update Live Rates in Store (All dynamic inclusive of 3% GST)
    liveRates['24K'].buyINR = landedPerGram24k;
    liveRates['24K'].sellINR = +(landedPerGram24k * 0.99).toFixed(2);
    liveRates['24K'].change24h = delta.percent;

    liveRates['22K'].buyINR = +(landedPerGram24k * (22 / 24)).toFixed(2);
    liveRates['22K'].sellINR = +(liveRates['22K'].buyINR * 0.99).toFixed(2);
    liveRates['22K'].change24h = delta.percent;

    liveRates['18K'].buyINR = +(landedPerGram24k * (18 / 24)).toFixed(2);
    liveRates['18K'].sellINR = +(liveRates['18K'].buyINR * 0.99).toFixed(2);
    liveRates['18K'].change24h = delta.percent;

    updateLiveRatesCards();
    renderRatesStream();
    updateValuationCalculator();
    renderProducts();
    updateVaultUI();
    updateCartUI();
  }

  // Update Clean 24K, 22K, 18K Live Rate Cards
  function updateLiveRatesCards() {
    const rate24k10g = formula.landed10g;
    const rate24k1g = formula.landedPerGram24k;
    const rate22k1g = liveRates['22K'].buyINR;
    const rate22k10g = rate22k1g * 10;
    const rate18k1g = liveRates['18K'].buyINR;
    const rate18k10g = rate18k1g * 10;

    if (rate24k10gElem) rate24k10gElem.textContent = formatMoney(rate24k10g);
    if (rate24kPerGramElem) rate24kPerGramElem.textContent = formatMoney(rate24k1g, true) + '/g';

    if (rate22k10gElem) rate22k10gElem.textContent = formatMoney(rate22k10g);
    if (rate22kPerGramElem) rate22kPerGramElem.textContent = formatMoney(rate22k1g, true) + '/g';

    if (rate18k10gElem) rate18k10gElem.textContent = formatMoney(rate18k10g);
    if (rate18kPerGramElem) rate18kPerGramElem.textContent = formatMoney(rate18k1g, true) + '/g';

    const deltaElem24 = document.getElementById('delta24k');
    const deltaElem22 = document.getElementById('delta22k');
    const deltaElem18 = document.getElementById('delta18k');

    if (formula.delta) {
      [deltaElem24, deltaElem22, deltaElem18].forEach(elem => {
        if (elem) {
          elem.textContent = formula.delta.formatted;
          elem.style.color = formula.delta.isPositive ? '#34D399' : '#FB7185';
          elem.style.borderColor = formula.delta.isPositive ? 'rgba(52, 211, 153, 0.3)' : 'rgba(251, 113, 133, 0.3)';
        }
      });
    }

    if (ratesLiveIndicatorElem) {
      ratesLiveIndicatorElem.innerHTML = `
        <span style="width: 8px; height: 8px; border-radius: 50%; background: #34D399; display: inline-block; box-shadow: 0 0 10px #34D399; animation: pulse 2s infinite;"></span>
        Live Bullion Feed (999 Imp RTGS)
      `;
    }
  }

  // Fetch Live Rates directly from Wholesale Bullion Feed
  async function fetchLiveDollarAndInrRates(isManual = false) {
    if (refreshRatesBtn && isManual) {
      refreshRatesBtn.disabled = true;
      refreshRatesBtn.textContent = 'Syncing...';
    }

    let bullionData = null;

    // Strategy 1: Fast local server proxy (/api/live-rates)
    try {
      const res = await fetch('/api/live-rates', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.success && (json.bullionRaw10g > 0 || json.banshreeRaw10g > 0)) {
          bullionData = json;
        }
      }
    } catch (e) {
      console.warn('Local proxy rate fetch note:', e);
    }

    // Strategy 2: Direct browser client streaming fetch from upstream server
    if (!bullionData) {
      try {
        const directRes = await fetch('https://bcast.banshreebullion.com:7768/VOTSBroadcastStreaming/Services/xml/GetLiveRateByTemplateID/banshree', { cache: 'no-store' });
        if (directRes.ok) {
          const text = await directRes.text();
          const lines = text.split(/\r?\n/);
          let raw10g = null, spot = 4165.48, inr = 94.969;
          for (const l of lines) {
            const cols = l.split('\t');
            if (cols.length < 5) continue;
            const name = cols[2];
            if (name && name.includes('GOLD 999 IMP RTGS')) {
              raw10g = parseFloat(cols[4]) || parseFloat(cols[5]);
            } else if (name && name.includes('GOLD SPOT')) {
              spot = parseFloat(cols[3]) || parseFloat(cols[4]);
            } else if (name && name.includes('INR')) {
              inr = parseFloat(cols[3]) || parseFloat(cols[4]);
            }
          }
          if (raw10g > 0) {
            bullionData = {
              bullionRaw10g: raw10g,
              goldSpotUSD: spot,
              usdInr: inr
            };
          }
        }
      } catch (e) {
        console.warn('Direct stream fetch fallback note:', e);
      }
    }

    if (bullionData) {
      const cfg = DATA.bullionFeedConfig || DATA.banshreeConfig;
      if (cfg) {
        cfg.lastBullionRaw = bullionData.bullionRaw10g || bullionData.banshreeRaw10g;
      }
      computeFormulaValues(bullionData.goldSpotUSD, bullionData.usdInr, bullionData);
      if (isManual) {
        showToast(`Live Bill Rate Synced: ₹${formatMoney(formula.landed10g)}/10g (GST Included)`);
      }
    }

    if (refreshRatesBtn) {
      refreshRatesBtn.disabled = false;
      refreshRatesBtn.textContent = 'Refresh';
    }
  }

  // Render Top Floating Rates Stream in INR (Incl. 3% GST)
  function renderRatesStream() {
    if (!ratesStreamContainer) return;
    const karats = ['24K', '22K', '18K', 'SILVER'];
    ratesStreamContainer.innerHTML = karats.map(k => {
      const item = liveRates[k];
      const deltaVal = typeof item.change24h === 'number' ? item.change24h : 0;
      const deltaFormatted = (deltaVal >= 0 ? '+' : '') + deltaVal.toFixed(2) + '%';
      const deltaColor = deltaVal >= 0 ? '#34D399' : '#FB7185';
      return `
        <div class="rate-item">
          <span class="rate-karat">${item.label}:</span>
          <span class="rate-val">${formatMoney(item.buyINR, true)}/g <small style="font-size: 10px; opacity: 0.7;">(incl. GST)</small></span>
          <span class="rate-badge" style="color: ${deltaColor}; border-color: ${deltaColor}40;">${deltaFormatted}</span>
        </div>
      `;
    }).join('<span style="color: rgba(255,255,255,0.2)">•</span>');
  }

  // Update Vault & Portfolio UI
  function updateVaultUI() {
    if (vaultPillGrams) {
      vaultPillGrams.textContent = `${vault.grams.toFixed(3)}g`;
    }

    const modalGrams = document.getElementById('modalVaultGrams');
    const modalValue = document.getElementById('modalVaultValue');
    const historyList = document.getElementById('modalVaultHistory');
    const valINR = vault.grams * (liveRates['24K']?.buyINR || 15120);

    if (modalGrams) modalGrams.textContent = `${vault.grams.toFixed(3)} grams`;
    if (modalValue) {
      modalValue.textContent = formatMoney(valINR);
    }

    // On-page My Portfolio section elements
    const portGrams = document.getElementById('portfolioGramsMain');
    const portValue = document.getElementById('portfolioValueMain');
    const portRate = document.getElementById('portfolioRatePerGram');
    if (portGrams) portGrams.textContent = `${vault.grams.toFixed(3)}g`;
    if (portValue) portValue.textContent = formatMoney(valINR);
    if (portRate) portRate.textContent = `₹${formatMoney(liveRates['24K']?.buyINR || 15120)}/g`;

    // Profile modal elements
    const profGrams = document.getElementById('profileModalGrams');
    const profValue = document.getElementById('profileModalValuation');
    if (profGrams) profGrams.textContent = `${vault.grams.toFixed(3)} grams`;
    if (profValue) profValue.textContent = formatMoney(valINR);

    if (historyList) {
      historyList.innerHTML = vault.history.map(item => `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-radius: 16px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); font-size: 13px;">
          <div>
            <div style="font-weight: 600; color: #FFF;">${item.desc}</div>
            <div style="font-size: 11px; color: #64748B;">${item.date}</div>
          </div>
          <div style="font-family: ui-monospace, monospace; font-weight: 700; color: ${item.grams >= 0 ? '#34D399' : '#FB7185'};">
            ${item.grams >= 0 ? '+' : ''}${item.grams.toFixed(3)}g
          </div>
        </div>
      `).join('');
    }
  }

  // Update Cart UI
  function updateCartUI() {
    const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    if (cartBadge) {
      cartBadge.textContent = totalCount;
      cartBadge.style.display = totalCount > 0 ? 'inline-flex' : 'none';
    }

    const cartItemsList = document.getElementById('cartItemsList');
    const cartTotalPrice = document.getElementById('cartTotalPrice');
    const cartTotalWeight = document.getElementById('cartTotalWeight');
    const cartGoldGramsNeeded = document.getElementById('cartGoldGramsNeeded');

    if (!cartItemsList) return;

    if (cart.length === 0) {
      cartItemsList.innerHTML = `
        <div style="text-align: center; padding: 40px 0; color: #64748B;">
          Your jewellery bag is currently empty.
        </div>
      `;
      if (cartTotalPrice) cartTotalPrice.textContent = formatMoney(0);
      if (cartTotalWeight) cartTotalWeight.textContent = '0.00g';
      if (cartGoldGramsNeeded) cartGoldGramsNeeded.textContent = '0.000g';
      return;
    }

    let sumINR = 0;
    let sumWeight = 0;

    cartItemsList.innerHTML = cart.map(item => {
      const karatRateWithGST = liveRates[item.purity]?.buyINR || liveRates['24K'].buyINR;
      const baseKaratRate = karatRateWithGST / 1.03; // Pre-GST base metal
      const metalINR = item.weightGrams * baseKaratRate;
      const makingINR = metalINR * (item.makingChargePercent / 100);
      const diamondINR = (item.diamondCarat || 0) * 95000;
      const itemTotalINR = (metalINR + makingINR + diamondINR) * 1.03;
      const totalItemINR = itemTotalINR * item.quantity;

      sumINR += totalItemINR;
      sumWeight += item.weightGrams * item.quantity;

      return `
        <div style="display: flex; gap: 14px; align-items: center; padding: 14px; border-radius: 18px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);">
          <img src="${item.image}" alt="${item.name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 14px;" />
          <div style="flex: 1; min-width: 0;">
            <div style="font-weight: 600; font-size: 14px; color: #FFF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.name}</div>
            <div style="font-size: 12px; color: #94A3B8; margin-top: 2px;">${item.karatLabel} • ${item.weightGrams}g</div>
            <div style="font-family: ui-monospace, monospace; font-weight: 700; color: var(--gold-primary); font-size: 13px; margin-top: 4px;">
              ${formatMoney(totalItemINR)}
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <button class="cart-qty-btn" data-id="${item.id}" data-action="minus" style="width: 28px; height: 28px; border-radius: 8px; background: rgba(255,255,255,0.08); border: none; color: #FFF; cursor: pointer;">-</button>
            <span style="font-size: 13px; font-weight: 700; min-width: 16px; text-align: center;">${item.quantity}</span>
            <button class="cart-qty-btn" data-id="${item.id}" data-action="plus" style="width: 28px; height: 28px; border-radius: 8px; background: rgba(255,255,255,0.08); border: none; color: #FFF; cursor: pointer;">+</button>
          </div>
        </div>
      `;
    }).join('');

    if (cartTotalPrice) cartTotalPrice.textContent = formatMoney(sumINR);
    if (cartTotalWeight) cartTotalWeight.textContent = `${sumWeight.toFixed(2)}g`;
    if (cartGoldGramsNeeded) {
      const gramsRequired = (sumINR / liveRates['24K'].sellINR * 0.95).toFixed(3);
      cartGoldGramsNeeded.textContent = `${gramsRequired}g`;
    }

    document.querySelectorAll('.cart-qty-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const action = e.target.getAttribute('data-action');
        const found = cart.find(i => i.id === id);
        if (!found) return;

        if (action === 'plus') found.quantity += 1;
        if (action === 'minus') {
          found.quantity -= 1;
          if (found.quantity <= 0) {
            cart = cart.filter(i => i.id !== id);
          }
        }
        updateCartUI();
      });
    });
  }

  // Calculate Precision Pure Gold Investment in INR (Zero Extra Fees)
  function updateValuationCalculator() {
    if (!calcWeightSlider) return;

    const weightGrams = parseFloat(calcWeightSlider.value) || 10;
    const selectedKarat = calcKaratSelector ? calcKaratSelector.value : '24K';

    if (calcWeightValue) calcWeightValue.textContent = `${weightGrams.toFixed(1)}g`;

    const karatRateWithGST = liveRates[selectedKarat]?.buyINR || liveRates['24K'].buyINR;
    const totalValINR = weightGrams * karatRateWithGST;
    const metalValINR = totalValINR / 1.03; // Net pure metal before 3% GST
    const taxValINR = totalValINR - metalValINR; // Exactly 3% GST

    const calcLiveRatePerGram = document.getElementById('calcLiveRatePerGram');
    if (calcLiveRatePerGram) {
      calcLiveRatePerGram.textContent = `${formatMoney(karatRateWithGST, true)} / g`;
    }

    const calcWeightSummary = document.getElementById('calcWeightSummary');
    if (calcWeightSummary) {
      calcWeightSummary.textContent = `${weightGrams.toFixed(3)} grams`;
    }

    if (calcMakingCharges) calcMakingCharges.innerHTML = '<span style="color: var(--emerald); font-weight: 700;">₹0 (Free • 0%)</span>';
    if (calcTotalValue) calcTotalValue.textContent = formatMoney(totalValINR);

    const btnLiveTotal = document.getElementById('calcBtnLiveTotal');
    if (btnLiveTotal) {
      btnLiveTotal.textContent = formatMoney(totalValINR);
    }

    if (calcGramsEquivalent) {
      calcGramsEquivalent.textContent = `${weightGrams.toFixed(3)}g Pure`;
    }

    // Projected 3-Year Value at historical gold CAGR of +13.8% p.a. (1.138^3 ≈ 1.474)
    const projected3Y = document.getElementById('calcProjected3Y');
    if (projected3Y) {
      projected3Y.textContent = formatMoney(totalValINR * 1.474);
    }
  }

  // Render Product Catalog in INR
  function renderProducts() {
    if (!productsGrid) return;

    productsGrid.innerHTML = DATA.products.map(product => {
      const karatRateWithGST = liveRates[product.purity]?.buyINR || liveRates['24K'].buyINR;
      const baseKaratRate = karatRateWithGST / 1.03; // Pre-GST base metal
      const baseMetalCostINR = product.weightGrams * baseKaratRate;
      const makingChargesINR = baseMetalCostINR * (product.makingChargePercent / 100);
      const diamondCostINR = (product.diamondCarat || 0) * 95000;
      const totalINR = (baseMetalCostINR + makingChargesINR + diamondCostINR) * 1.03;

      const gramsRequired = (totalINR / liveRates['24K'].sellINR).toFixed(3);

      return `
        <div class="liquid-card product-card">
          <div>
            <div class="product-image-box">
              <img src="${product.image}" alt="${product.name}" loading="lazy" />
              <span class="product-tag">${product.karatLabel}</span>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px;">
              <span style="font-size: 13px; font-weight: 700; color: var(--gold-400); font-family: ui-monospace, monospace;">
                ${product.weightGrams}g Gold
              </span>
              <span style="font-size: 12px; color: #94A3B8;">
                ★ ${product.rating} (${product.reviews})
              </span>
            </div>

            <h3 class="font-serif-luxury" style="font-size: 17px; font-weight: 700; color: #FFF; margin-bottom: 6px; line-height: 1.35;">${product.name}</h3>
            <p style="font-size: 12.5px; color: var(--text-tertiary); line-height: 1.45; margin-bottom: 16px;">${product.description}</p>
          </div>

          <div style="padding-top: 14px; border-top: 1px solid var(--border-subtle);">
            <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px;">
              <div>
                <div style="font-size: 11px; color: var(--text-tertiary); text-transform: uppercase; font-weight: 600;">Live Rate (incl. 3% GST)</div>
                <div style="font-size: 21px; font-weight: 800; font-family: var(--font-sans); color: var(--gold-400); letter-spacing: -0.02em;">
                  ${formatMoney(totalINR)}
                </div>
              </div>
              <div style="text-align: right;">
                <div style="font-size: 11px; color: var(--text-tertiary); text-transform: uppercase; font-weight: 600;">Vault Gold</div>
                <div style="font-size: 13.5px; font-weight: 700; color: var(--emerald); font-family: ui-monospace, monospace;">
                  ${gramsRequired}g
                </div>
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <button class="btn btn-liquid-glass add-to-bag-btn" data-id="${product.id}" style="font-size: 12.5px; padding: 10px 14px;">
                Add to Bag
              </button>
              <button class="btn btn-liquid-gold pay-gold-btn" data-id="${product.id}" data-grams="${gramsRequired}" style="font-size: 12.5px; padding: 10px 14px;">
                Pay with Gold
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    document.querySelectorAll('.add-to-bag-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const prod = DATA.products.find(p => p.id === id);
        if (prod) {
          const existing = cart.find(i => i.id === id);
          if (existing) existing.quantity += 1;
          else cart.push({ ...prod, quantity: 1 });
          updateCartUI();
          showToast(`Added "${prod.name}" to your jewellery bag.`);
        }
      });
    });

    document.querySelectorAll('.pay-gold-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const gramsNeeded = parseFloat(e.target.getAttribute('data-grams'));
        const prod = DATA.products.find(p => p.id === id);

        if (vault.grams >= gramsNeeded) {
          vault.grams -= gramsNeeded;
          vault.history.unshift({
            id: Date.now(),
            type: 'redeem',
            desc: `Redeemed for ${prod.name}`,
            grams: -gramsNeeded,
            date: 'Today'
          });
          updateVaultUI();
          showToast(`Success! Redeemed ${gramsNeeded.toFixed(3)}g gold for "${prod.name}".`);
        } else {
          showToast(`Insufficient vault gold (${vault.grams.toFixed(2)}g available). You need ${gramsNeeded.toFixed(2)}g.`);
          openModal(vaultModal);
        }
      });
    });
  }

  // Modal Helpers (with Background Scroll Lock)
  function openModal(modal) {
    if (modal) {
      modal.classList.add('open');
      document.body.classList.add('modal-open');
    }
  }

  function closeModal(modal) {
    if (modal) {
      modal.classList.remove('open');
      if (!document.querySelector('.modal-backdrop.open')) {
        document.body.classList.remove('modal-open');
      }
    }
  }

  // Navigation & Action Modals
  document.getElementById('openVaultBtn')?.addEventListener('click', () => {
    updateVaultUI();
    openModal(vaultModal);
  });

  document.getElementById('openProfileBtn')?.addEventListener('click', () => {
    updateVaultUI();
    openModal(profileModal);
  });

  document.getElementById('profileViewVaultBtn')?.addEventListener('click', () => {
    closeModal(profileModal);
    updateVaultUI();
    openModal(vaultModal);
  });

  document.getElementById('sectionOpenVaultBtn')?.addEventListener('click', () => {
    updateVaultUI();
    openModal(vaultModal);
  });

  document.getElementById('navPortfolioLink')?.addEventListener('click', (e) => {
    const portfolioSec = document.getElementById('my-portfolio');
    if (portfolioSec) {
      portfolioSec.scrollIntoView({ behavior: 'smooth' });
    }
  });

  document.getElementById('openCartBtn')?.addEventListener('click', () => {
    updateCartUI();
    openModal(cartModal);
  });

  // Global contact submission handler
  window.handleContactSubmit = function(e) {
    if (e && e.preventDefault) e.preventDefault();
    const name = document.getElementById('contactName')?.value || 'Investor';
    const phone = document.getElementById('contactPhone')?.value || '';
    const qty = document.getElementById('contactQuantity')?.value || '10g';
    
    showToast(`Thank you, ${name}! Your inquiry for ${qty} has been dispatched to our bullion trading desk.`);
    const form = document.getElementById('contactInquiryForm');
    if (form) form.reset();
  };

  let currentPendingOrder = null;
  const bookingFormView = document.getElementById('bookingFormView');
  const bookingSuccessView = document.getElementById('bookingSuccessView');

  document.querySelectorAll('.modal-close-trigger').forEach(trigger => {
    trigger.addEventListener('click', () => {
      closeModal(vaultModal);
      closeModal(cartModal);
      closeModal(bookingModal);
      closeModal(profileModal);
    });
  });

  [vaultModal, cartModal, bookingModal, profileModal].forEach(m => {
    m?.addEventListener('click', (e) => {
      if (e.target === m) closeModal(m);
    });
  });

  // Calculator Inputs
  calcWeightSlider?.addEventListener('input', updateValuationCalculator);
  calcKaratSelector?.addEventListener('change', updateValuationCalculator);
  calcMakingSlider?.addEventListener('input', updateValuationCalculator);

  // Allocate Button from Calculator -> Opens Purchasing Details & Book Now Modal
  document.getElementById('calcInstantBuyBtn')?.addEventListener('click', () => {
    const weightGrams = parseFloat(calcWeightSlider.value) || 10;
    const selectedKarat = calcKaratSelector ? calcKaratSelector.value : '24K';
    const liveRateWithGST = liveRates[selectedKarat]?.buyINR || liveRates['24K'].buyINR;
    const totalAmount = weightGrams * liveRateWithGST;
    const metalValue = totalAmount / 1.03;
    const gstAmount = totalAmount - metalValue;

    currentPendingOrder = {
      grams: weightGrams,
      karat: selectedKarat,
      liveRate: liveRateWithGST,
      total: totalAmount,
      metalValue: metalValue,
      gst: gstAmount
    };

    // Populate Purchasing Details in Modal
    const titleElem = document.getElementById('bookModalAssetTitle');
    const rateElem = document.getElementById('bookModalLiveRate');
    const weightElem = document.getElementById('bookModalWeight');
    const metalElem = document.getElementById('bookModalMetalValue');
    const gstElem = document.getElementById('bookModalGST');
    const totalElem = document.getElementById('bookModalTotalPayable');
    const allocGramsElem = document.getElementById('bookModalAllocatedGrams');
    const btnAmountElem = document.getElementById('bookNowBtnAmount');

    const rateRowElem = document.getElementById('bookModalLiveRateRow');
    if (rateRowElem) rateRowElem.textContent = `${formatMoney(liveRateWithGST, true)} / g`;
    if (titleElem) titleElem.textContent = `${weightGrams.toFixed(1)}g Pure ${selectedKarat} Swiss Bullion`;
    if (rateElem) rateElem.textContent = `${formatMoney(liveRateWithGST, true)}/g (incl. GST)`;
    if (weightElem) weightElem.textContent = `${weightGrams.toFixed(3)} grams`;
    if (metalElem) metalElem.textContent = formatMoney(metalValue);
    if (gstElem) gstElem.textContent = formatMoney(gstAmount);
    if (totalElem) totalElem.textContent = formatMoney(totalAmount);
    if (allocGramsElem) allocGramsElem.textContent = `${weightGrams.toFixed(3)}g`;
    if (btnAmountElem) btnAmountElem.textContent = formatMoney(totalAmount);

    // Show booking form and hide success screen
    if (bookingFormView) bookingFormView.style.display = 'block';
    if (bookingSuccessView) bookingSuccessView.style.display = 'none';

    openModal(bookingModal);
  });

  // Book Now Button Handler
  document.getElementById('bookNowConfirmBtn')?.addEventListener('click', () => {
    if (!currentPendingOrder) return;

    const { grams, karat, total } = currentPendingOrder;
    vault.grams += grams;
    vault.history.unshift({
      id: Date.now(),
      type: 'buy',
      desc: `Booked ${grams}g ${karat} Pure Swiss Bullion`,
      grams: grams,
      date: 'Today'
    });
    updateVaultUI();

    const certSerial = '#JV-CH-' + Math.floor(10000 + Math.random() * 90000);
    const certElem = document.getElementById('successCertificateId');
    const successGramsElem = document.getElementById('successGramsText');
    const successAmtElem = document.getElementById('successAmountPaid');

    if (certElem) certElem.textContent = certSerial;
    if (successGramsElem) successGramsElem.textContent = `${grams.toFixed(3)}g of ${karat} Swiss Bullion`;
    if (successAmtElem) successAmtElem.textContent = formatMoney(total);

    if (bookingFormView) bookingFormView.style.display = 'none';
    if (bookingSuccessView) bookingSuccessView.style.display = 'block';

    showToast(`Order Confirmed! ${grams}g 24K Swiss Bullion booked & allocated.`);
  });

  // View In Vault Button from Confirmation Screen
  document.getElementById('viewInVaultBtn')?.addEventListener('click', () => {
    closeModal(bookingModal);
    updateVaultUI();
    openModal(vaultModal);
  });

  // Tab Switcher in Console
  document.querySelectorAll('.console-tab-btn').forEach(tabBtn => {
    tabBtn.addEventListener('click', (e) => {
      document.querySelectorAll('.console-tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');

      const targetTab = e.target.getAttribute('data-tab');
      document.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
      const activePane = document.getElementById(`tab-${targetTab}`);
      if (activePane) activePane.style.display = 'block';
    });
  });

  // Checkout Buttons
  document.getElementById('checkoutCashBtn')?.addEventListener('click', () => {
    cart = [];
    updateCartUI();
    closeModal(cartModal);
    showToast('Payment successful via UPI / NetBanking! Your order has been placed with insured delivery.');
  });

  document.getElementById('checkoutGoldBtn')?.addEventListener('click', () => {
    const totalINR = cart.reduce((sum, item) => {
      const karatRateWithGST = liveRates[item.purity]?.buyINR || liveRates['24K'].buyINR;
      const baseKaratRate = karatRateWithGST / 1.03; // Pre-GST base metal
      const metalINR = item.weightGrams * baseKaratRate;
      const makingINR = metalINR * (item.makingChargePercent / 100);
      const diamondINR = (item.diamondCarat || 0) * 95000;
      return sum + ((metalINR + makingINR + diamondINR) * 1.03 * item.quantity);
    }, 0);

    const gramsRequired = parseFloat((totalINR / liveRates['24K'].sellINR * 0.95).toFixed(3));

    if (vault.grams >= gramsRequired) {
      vault.grams -= gramsRequired;
      vault.history.unshift({
        id: Date.now(),
        type: 'redeem',
        desc: `Shopping bag redemption with 5% bonus`,
        grams: -gramsRequired,
        date: 'Today'
      });
      cart = [];
      updateVaultUI();
      updateCartUI();
      closeModal(cartModal);
      showToast(`Success! Redeemed ${gramsRequired}g gold with 5% making charge bonus!`);
    } else {
      showToast(`Insufficient vault gold (${vault.grams.toFixed(2)}g available). You need ${gramsRequired}g.`);
    }
  });

  // Manual Refresh Button Listener
  refreshRatesBtn?.addEventListener('click', () => {
    fetchLiveDollarAndInrRates(true);
  });

  // Initialize with formula calculation
  computeFormulaValues(DATA.formulaState.goldSpotUSD, DATA.formulaState.usdInrRate);

  // Fetch live rates immediately on launch
  fetchLiveDollarAndInrRates();

  // Dynamic real-time auto-refresh from wholesale bullion feed every 10 seconds
  setInterval(fetchLiveDollarAndInrRates, 10000);
});
