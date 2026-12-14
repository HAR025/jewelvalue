# JewelValue — Live Bullion Investment & Haute Joaillerie

An institutional luxury gold investment, live bullion exchange, and fine jewellery platform operating in **Indian Rupees (INR - ₹)**, built as a fast static web application ready for GitHub Pages and local Node.js serving.

---

## Key Features & Pages

- **Home (`index.html`)**: Luxury hero with live market snapshot, 24K/22K/18K & Silver 999/98.2 bill rates, dynamic without-bill retail cash rates, interactive Direct Bullion Purchase & Valuation Studio, portfolio overview, featured jewellery with Bag integration, and quick callback desk.
- **Live Exchange (`liverates.html`)**: Real-time ticker tape, XAU/USD, XAG/USD, USD/INR, Gold/Silver ratio cards, interactive intraday SVG price chart, official bill & without-bill tables, and instant live-rate booking.
- **Portfolio Terminal (`portfolio.html`)**: Share-market style bullion wealth terminal with live P&L, asset allocation bar, Buy/Sell simulator (Grams or INR), Brink's armored doorstep delivery requests, CSV export, and printable Contract Notes.
- **Fine Jewellery (`jewellery.html` & `jewellery-detail.html`)**: 6 curated collections (36 masterpieces) with category filtering, search & sorting, live weight-calibrated pricing, specification breakdowns, Jewellery Bag checkout (UPI/RTGS or Pay with Vault Gold), and WhatsApp concierge booking.
- **Investor Profile & Swarna SIP (`profile.html`)**: Editable KYC identity, Settlement Wallet (deposit/withdraw), Swarna SIP Wealth Builder (+3% bonus grams + instant SIP execution), Bank/UPI settings, saved armored delivery addresses, live price alerts, and order/delivery tracking.
- **Contact & Trade Desk (`contact.html`)**: Direct bullion desk channels, ticketed trade enquiry form, market hours, and FAQ accordion.

---

## Project Structure

```text
jewelvalue/
├── index.html               # Home overview, live rates & valuation studio
├── liverates.html           # Live exchange rates & intraday SVG chart
├── portfolio.html           # Share-market style portfolio & trade ledger
├── jewellery.html           # 6 luxury jewellery & bullion collections
├── jewellery-detail.html    # 36 sub-collection items with live specs & bag
├── profile.html             # Investor profile, Swarna SIP, wallet & alerts
├── contact.html             # Trade desk, inquiry form & FAQs
├── css/
│   └── jv-shared.css        # Unified header, footer, bag drawer & animations
├── js/
│   └── jv-core.js           # Unified state, live rates engine & UI chrome
└── server.js                # Optional local Node.js dev server & API proxy
```

---

## Run Locally

```bash
# Using Node.js proxy server
node server.js
# Visit http://localhost:3000
```

Or open `index.html` directly / serve statically with any HTTP server.

---

## Live GitHub Pages Site

- Repository: `https://github.com/HAR025/jewelvalue`
- Live Website: `https://har025.github.io/jewelvalue/`
