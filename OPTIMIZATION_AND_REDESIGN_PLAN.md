# MFS Hardware Store — Optimization, Mobile-First Redesign, CRM & WhatsApp Agent Plan

This master plan outlines how we evolve **MFS Hardware Store** from the current MVP into a fast, mobile-first, zero-clutter hardware e-commerce platform that outperforms **Jumia** and **Kilimall** on speed, clarity, and customer trust—while laying the foundation for a **CRM, automated retention, and WhatsApp AI Agent**.

---

## Phase 1: Immediate Fixes (DB, Cart/Wishlist Bugs & Shell Cleanup)
Before redesigning screens, the underlying data layer must be 100% reliable:
1. **Unify Cart Storage (`mfsCart`):**
   - Standardize item quantity field to `quantity` (while supporting legacy `qty` reads) and match variants by `cartId` (`id|sku`) so multi-variant items never collide.
   - Fix `core.js` (`checkCartExpiry`) and `checkout.js` (`placeOrder`) to clear `mfsCart` (not `cart`).
2. **Unify Wishlist Storage (`mfsWishlist`):**
   - Standardize `mfsWishlist` to store product ID strings everywhere (`01index.html`, `products-listing.js`, `product-detail.js`, `wishlist.js`), with backward-compatible normalization if an object is encountered.
3. **Fix Firestore Order & Product Sync:**
   - Wire `checkout.js` `placeOrder()` to call `MFS.orders.save(order)` so every customer order is persisted in Firestore `orders` (with `localStorage` fallback).
   - Fix `firebase.js` `products.getById()` fallback to read `mfsProducts` (not just `products`).
   - Fix `product-detail.js` image resolution to support `p.images[0] || p.image`.
4. **Fix HTML & Navigation Bugs:**
   - Replace dead `href="#"` links in `01index.html` and `04cart.html` with `08account.html`, `09wishlist.html`, `10track-order.html`, and `tel:+254716356483`.
   - Fix stray `>` in `01index.html`, duplicate `id` in `03product.html`, `cartCount` → `cart-count` in `11paint-studio.html`, and duplicate `'Gate / Grille'` key in `BASCO_FINISHES`.

---

## Phase 2: Mobile-First UI/UX Redesign (Outperforming Jumia & Kilimall)

### Why We Can Beat Jumia & Kilimall for Hardware
Jumia and Kilimall are general marketplaces crowded with popups, ads, and cross-border clutter. MFS Hardware wins by being **hyper-focused on building materials & tools**, **instant-loading**, and **thumb-friendly on phones**:

1. **Zero AI Emojis — 100% Crisp Custom SVG System:**
   - Strip every Unicode emoji (`🎨`, `🔧`, `⚡`, `✅`, `🛒`, `❤️`, `🤖`, etc.) from HTML and JS.
   - Use a lightweight inline SVG sprite / icon set for hardware categories (Power Tools, Paints, Tiles, Steel & Cement, Plumbing, Electrical, Roofing, Welding, Safety, Ceiling) and UI controls.

2. **Zero-Wasted-Space Mobile Layout:**
   - **Sticky Top Bar (Compact 52px):** Brand mark + full-width Search input (`Search cement, D12, Duracoat...`) + instant WhatsApp icon.
   - **Horizontal Scrollable Category Pills:** Directly below the search bar—no bulky multi-row desktop menus on mobile.
   - **Sticky Bottom Mobile Navigation (4 items, 56px):** `Home` | `Categories` | `Cart (badge)` | `Account` — always within thumb reach.
   - **2-Column Dense Product Grid on Mobile:**
     - Clean 1:1 or 4:5 image container with `loading="lazy"`.
     - Max **2 micro-badges** (e.g., `-15%` discount, `In Stock`).
     - **2-line clamped title** + Unit of Measure clarity (e.g., `per 50kg bag`, `per 4L tin`).
     - Bold `KES` price + struck-through compare price.
     - **44×44px Quick-Add SVG button** right on the card so contractors can build a cart in seconds without page reloads.

3. **Zero-Clutter Admin Dashboard (`06admin.html`, `07admin-product-list.html`, `12admin-banners.html`):**
   - Remove `admin-ai-assist.js` floating widget and legacy `admin-auth.js`.
   - Compact KPI strip (4 cards in a 2×2 mobile grid / 4×1 desktop row) + tabbed workspace (`Orders`, `Products`, `Customers/CRM`, `Banners`) so nothing wastes vertical space on small screens.

4. **HD Imagery & Paint Studio Upgrade (`assets/03images/` + `11paint-studio.html`):**
   - Replace low-res `<10 KB` thumbnails (`shs34.jpg`, `500l.jpg`, `white-marble tiles.jpg`, `vinylmatt.jpg`, `boschoffers.jpg`, etc.) and unoptimized >75 KB images with **Cloudinary responsive URLs** (`f_auto,q_auto,w_800` for detail, `w_400` for cards).
   - Upgrade `11paint-studio.html` to share the unified header/footer, use crisp SVG finish/surface icons, and render high-definition colour swatches + room surface previews.

---

## Phase 3: Customer Bond, CRM & Automated Retention

### 3.1 Firestore `customers` Collection (CRM Core)
Currently `customers` does not exist in Firestore. We will introduce `customers/{phone}`:
- **Fields:** `phone` (primary key), `name`, `email`, `location`, `segment` (`"contractor" | "diy" | "hardware_reseller"`), `totalOrders`, `totalSpend`, `lastOrderAt`, `topCategories[]`, `savedProjects[]`, `optInWhatsApp`, `optInEmail`, `createdAt`.
- **Auto-Sync:** Updated automatically on checkout (`05checkout.html`) and account registration (`08account.html`).
- **Customer Acknowledgement & Bond:**
  - Personalized greeting on `01index.html` / `08account.html` (*"Welcome back, [Name]"*).
  - **Saved Project Lists / Job Baskets:** Let builders save named material lists (e.g., *"Narumoru Site Phase 1"*) and reorder in 1 tap.
  - **Admin CRM View:** Filter customers by segment, spend tier, or days since last order; 1-click WhatsApp follow-up or bulk New Arrivals broadcast list export.

### 3.2 Automated Retention & Community
- **Community Channel ("MFS Builders & New Arrivals"):** Opt-in checkbox at checkout & account page for WhatsApp Broadcasts and Email Digests.
- **Automated Email & WhatsApp Triggers** (via Netlify Functions / Firebase Cloud Functions + Resend for email):
  1. **Order Confirmation & Thank-You:** Sent immediately with Order ID + `10track-order.html?id=...` link.
  2. **Replenishment Nudge (Day 14 / Day 30):** *"Need more cement, nails, or paint for your project? Reorder in 1 tap."*
  3. **New Arrivals & Flash Deals Digest:** Weekly/bi-weekly community update showcasing newly added products from Firestore.

---

## Phase 4: WhatsApp AI Agent (Post-Optimization)
Once the product catalog, HD media, and `customers` CRM are clean:
- **Channel:** WhatsApp Business Cloud API (webhook on Netlify Functions / Node serverless).
- **Capabilities:**
  - Live product & stock lookup from Firestore `products` (*"How much is Simba Cement 50kg?"*).
  - Guided paint/tile quantity calculation (*"How many litres for a 4m × 5m room?"*).
  - Live order status lookup from Firestore `orders` (*"Where is MFS-849201?"*).
  - Direct cart/checkout link generation and seamless handoff to human staff for bulk RFQs.
