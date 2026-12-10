# MFS Hardware — Separate CRM, QR Lead Capture, HD Simulator Studios & WhatsApp AI Agent Architecture

This document defines the next-stage architecture for **MFS Hardware Store** based on deep research into photorealistic browser rendering, hardware e-commerce conversion, and omnichannel CRM/WhatsApp automation.

---

## 1. System Separation Strategy

To keep the storefront faster than Jumia and Kilimall on mobile phones while giving staff and builders powerful tools:

| Module | Route / Deployment | Purpose | Shared Backend |
| :--- | :--- | :--- | :--- |
| **Core Storefront** | `/` (`01index.html`), `/products`, `/product`, `/cart`, `/checkout` | Fast product discovery, 2-col mobile grid, 3-step checkout | Firebase `mfs-hardware` (`products`, `orders`, `settings`) |
| **Paint Studio** | `/paint-studio` (`11paint-studio.html`) | Real-time HD room/house tinting + litres/tin calculator | Reads `products` (Paints), writes to `mfsCart` |
| **Tile Studio** | `/tile-studio` (`13tile-studio.html`) | Real-time HD floor/wall tile perspective preview + boxes/adhesive calculator | Reads `products` (Tiles), writes to `mfsCart` |
| **Roofing Studio** | `/roofing-studio` (`14roofing-studio.html`) | Real-time HD roof profile & colour preview + sheets/ridge-cap/nails calculator | Reads `products` (Roofing), writes to `mfsCart` |
| **QR Opt-In Page** | `/join` (`subscribe.html`) | 10-second mobile subscription via counter QR or WhatsApp agent link | Writes to Firestore `customers/{phone}` |
| **Separate CRM App** | Standalone (`crm/` or separate Netlify site) | Client management, RFM segments, printable QR generator, email/WhatsApp campaigns | Firebase `mfs-hardware` (`customers`, `orders`, `campaigns`) + Brevo/Resend |
| **WhatsApp AI Agent** | WhatsApp Business Cloud API + Serverless Webhook | Live product Q&A, construction estimator, deep-links to store/studios, CRM opt-in | Firestore `products`, `orders`, `customers` |

---

## 2. Separate CRM & QR/Barcode Lead Capture

### 2.1 How Clients Subscribe (Zero-Friction)
1. **Counter / Receipt QR Code & WhatsApp Agent Link:**
   - Physical QR poster at the Muriru store counter + printed on receipts + sent by the WhatsApp AI agent.
   - Scanning opens `/join` (`subscribe.html`) OR `https://wa.me/254716356483?text=JOIN%20MFS`.
2. **10-Second Opt-In Form (`/join`):**
   - **Name**, **Kenya `+254` Phone (`07...` / `01...`)**, **Email** (for New Arrivals & Offers), **Location**, and **Role** (*Contractor / Fundi*, *Homeowner / DIY*, *Hardware Reseller*).
   - Saves directly to Firestore `customers/{normalizedPhone}` and optionally syncs to **Brevo** (for bulk email newsletters) and **Resend** (for instant welcome/order emails).

### 2.2 Firestore `customers` Collection Schema
```json
{
  "phone": "0712345678",
  "name": "John Kamau",
  "email": "john@example.com",
  "location": "Narumoru",
  "segment": "contractor",
  "rfmTier": "champion",
  "totalOrders": 6,
  "totalSpend": 84500,
  "lastOrderAt": "2026-12-08T10:15:00Z",
  "preferredCategories": ["Cement", "Paints", "Roofing"],
  "optInWhatsApp": true,
  "optInEmail": true,
  "source": "qr_counter",
  "createdAt": "serverTimestamp"
}
```

### 2.3 Email & Community Broadcasts
- **Transactional Emails (Resend):** Instant order confirmation, tracking link (`10track-order.html?id=...`), and welcome email after QR scan.
- **Bulk & Automated Campaigns (Brevo / CRM):**
  - *New Arrivals Digest:* Send newly uploaded Firestore products to all opted-in clients.
  - *Phase-Based Cross-Sell:* Customers who bought Cement/Steel receive Paint/Tiles/Roofing offers 14 days later.
  - *Dormant Contractor Win-Back:* Alert staff or auto-send trade offers when a regular contractor hasn't ordered in 30+ days.

---

## 3. Real-Time HD Simulator Studios (Paint, Tiles, Roofing)

### 3.1 Photorealistic Rendering Engine (Zero-Lag on Mobile)
Instead of flat colour boxes or heavy 3D downloads, all three studios use **HTML5 `<canvas>` luminance-preserving compositing**:
1. **Base Layer:** HD architectural photo (living room, house exterior, tiled floor, pitched roof) with natural shadows and highlights.
2. **Alpha-Feathered Mask Layer:** Isolates *only* the target surface (walls, floor plane, or roof sheets), preserving furniture, windows, and trim.
3. **Luminance-Preserving Blend:** `ctx.globalCompositeOperation = 'color'` (plus subtle `multiply` at `0.15` alpha for deep shadows and `screen` for glossy highlights) applies the exact selected paint hex, tile texture, or mabati colour in real time at 60fps.

### 3.2 Engineering Calculators per Studio
- **Paint Studio (`/paint-studio`):**
  - Inputs: Room/Wall Length, Height, Number of Walls, Doors/Windows deduction, Coats (`1–3`), Finish/Brand coverage (`m²/L`).
  - Output: Exact **Litres required** + optimal **20L / 4L / 1L tin breakdown** + Primer recommendation → 1-click Add to Cart.
- **Tile Studio (`/tile-studio`):**
  - Inputs: Floor/Wall Length × Width, Tile Size (`60×60cm`, `40×40cm`, `30×60cm`), Wastage (`10%` default), Grout colour & pattern (`Straight`, `Brick`, `Diagonal`).
  - Output: Exact **Number of Tiles & Boxes**, **Tile Adhesive (20kg bags)**, and **Grout (kg)** → 1-click Add to Cart.
- **Roofing Studio (`/roofing-studio`):**
  - Inputs: Building Length, Width, Roof Style (`Gable`, `Hip`, `Mono-pitch`), Pitch angle, Sheet Profile (`Box Profile`, `Tile Profile`, `Corrugated`) & Gauge (`28G` / `30G`).
  - Output: Exact **Number of Sheets (by length)**, **Ridge Caps**, and **Roofing Nails (kg)** → 1-click Add to Cart.

---

## 4. WhatsApp Product-Expert AI Agent

Lives inside WhatsApp (`WhatsApp Business Cloud API` → Serverless Webhook → LLM + Firestore):
1. **Live Catalog & Deep-Linking:** Searches Firestore `products` for stock & KES price and replies with direct website product links (`03product.html?id=...`).
2. **On-Demand Estimator:** Calculates Paint litres, Tile boxes, or Roofing sheets directly in chat from customer dimensions, then links them to the matching Studio (`/paint-studio`, `/tile-studio`, `/roofing-studio`) or builds a WhatsApp/website order.
3. **CRM & QR Lead Loop:** Automatically registers new WhatsApp contacts in Firestore `customers/{phone}` and sends the `/join` subscription link/QR for email & new-arrivals alerts.
