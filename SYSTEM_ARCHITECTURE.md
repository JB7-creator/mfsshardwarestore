# MFS Hardware Store — Full System Design & Architecture Specification

**Project:** MFS Hardware Store (*"Feel My Style"*)  
**Location / Storefront Contact:** Muriru, Narumoru | `+254 716 356 483`  
**Architecture Type:** Static Multi-Page Application (MPA) with Serverless BaaS (Firebase)  
**Document Purpose:** Complete technical and UX specification of the existing MVP, written so any engineer, designer, or stakeholder can understand how the storefront, admin portal, buttons, data flows, and integrations work end-to-end.

---

## 1. Executive Summary

MFS Hardware Store is a web-based hardware e-commerce platform and admin portal built with **vanilla HTML5, CSS3, and modular ES6 JavaScript**—with no build step, bundler, or backend server. It is hosted on **Netlify** using clean URL rewrites (`_redirects`) and HTTP caching rules (`netlify.toml`).

All persistent catalog, order, and banner data lives in **Google Firebase (Firestore + Firebase Authentication)**, paired with an aggressive **`localStorage` caching and offline-fallback layer** so pages render quickly even on slow connections. Product and banner media are uploaded via **Cloudinary**, and customer order inquiries/confirmations integrate directly with **WhatsApp** (`wa.me/254716356483`).

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser (Storefront & Admin MPA)"]
        HTML["13 Static HTML Pages"]
        CSS["CSS Layer (style.css, admin.css, inline styles)"]
        JS["JS Modules (firebase.js, core.js, page scripts)"]
        LS["Browser localStorage (Cart, Wishlist, User, Product Cache)"]
    end

    subgraph Hosting["Netlify Edge"]
        Redir["_redirects (Clean URLs)"]
        Cache["netlify.toml (Cache-Control Headers)"]
    end

    subgraph Cloud["External Services & BaaS"]
        FS["Firebase Firestore (products, orders, settings)"]
        FA["Firebase Auth (Admin Email/Password)"]
        CLD["Cloudinary Upload Widget (Product & Banner Images)"]
        GROQ["Groq API (llama-3.3-70b-versatile Admin AI)"]
        WA["WhatsApp Deep Links (Order & Inquiry Handoff)"]
    end

    Hosting -->|"Serves HTML/CSS/JS/Images"| Client
    JS <-->|"Read/Write"| LS
    JS <-->|"v10.12.0 SDK"| FS
    JS <-->|"Admin Session"| FA
    JS -->|"Image Upload"| CLD
    JS -->|"Admin Copy/Pricing"| GROQ
    HTML -->|"Order & Chat Links"| WA
```

### Technology Stack
| Layer | Technology | Details |
| :--- | :--- | :--- |
| **Hosting & Routing** | Netlify | Clean URLs via `_redirects`; cache rules via `netlify.toml` |
| **Markup & Styling** | HTML5 + CSS3 | `style.css` (storefront), `admin.css` (admin), Google Fonts (`Inter`), FontAwesome `6.5.0` |
| **Application Logic** | Vanilla JavaScript | ES Modules (`firebase.js`, `admin*.js`) + global scripts (`core.js`, page scripts) |
| **Database** | Firebase Firestore | Collections: `products`, `orders`, `settings` |
| **Authentication** | Firebase Auth (Admin) / `localStorage` (Customer) | Email/password for Admin; Phone + 4-digit PIN in `localStorage` for Customers |
| **Media Management** | Cloudinary + Local Assets | Cloudinary Upload Widget in Admin; static fallback/brand images in `assets/03images/` |
| **Analytics & AI (Admin)** | Chart.js + Groq API | 7-day revenue bar chart; Groq `llama-3.3-70b-versatile` assistant |
| **Messaging** | WhatsApp (`wa.me/254716356483`) | Pre-filled product inquiries, cart orders, and checkout confirmations |

---

## 3. Hosting, Caching & URL Routing

### 3.1 Clean URL Mapping (`_redirects`)
Netlify maps clean paths to numbered HTML files using `200` status rewrites (with `/* -> /01index.html 404` fallback):

| Clean URL | Target File | Audience | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | `01index.html` | Customer | Main storefront homepage |
| `/products` | `02products.html` | Customer | Filterable, sortable product catalog |
| `/product` | `03product.html` | Customer | Single product detail (`?id=...`) |
| `/cart` | `04cart.html` | Customer | Shopping cart & delivery selector |
| `/checkout` | `05checkout.html` | Customer | 3-step checkout & order placement |
| `/account` | `08account.html` | Customer | Phone+PIN sign-in, order history, profile |
| `/wishlist` | `09wishlist.html` | Customer | Saved items & category suggestions |
| `/track` | `10track-order.html` | Customer | Order status lookup (ID or phone) |
| `/paint-studio` | `11paint-studio.html` | Customer | Interactive 6-step paint configurator |
| `/admin-login` | `07admin-login.html` | Admin | Firebase Auth login screen |
| `/admin` | `06admin.html` | Admin | Orders, revenue analytics & customer table |
| `/admin-products` | `07admin-product-list.html` | Admin | Product CRUD, variants, specs & pricing |
| `/banners` | `12admin-banners.html` | Admin | Homepage slider, side banner & brand logo CMS |

### 3.2 Cache Strategy (`netlify.toml`)
- `/*.html`: `public, max-age=0, must-revalidate` (always fresh HTML).
- `/assets/01css/*` & `/assets/02js/*`: `public, max-age=604800` (1 week).
- `/assets/03images/*`: `public, max-age=31536000, immutable` (1 year).

---

## 4. Storefront UI & Button Architecture

### 4.1 Global Navigation Shell
Across the main storefront pages (`02products.html`, `03product.html`, `08account.html`, `09wishlist.html`, `10track-order.html`), navigation is organized into a **3-tier sticky header** and a **4-column footer**:

1. **Top Utility Bar (`.top-bar`):**
   - Left: Store location (`Muriru, Narumoru`) and phone (`+254 716 356 483`).
   - Right: `Sign In` (`08account.html`) and `Track Order` (`10track-order.html`).
2. **Main Header (`.main-header`):**
   - Left: Brand Logo (`MFS Hardware` / `Feel My Style`) linking to `01index.html`.
   - Center: **Search Bar (`.search-bar`)** — Category `<select>` dropdown + `#globalSearch` text input + Search button (calls `performSearch()`).
   - Right: **Action Icons (`.header-icons`)** — `Account`, `Wishlist`, `Cart` (with live `#cart-count` badge), and a green `WhatsApp` CTA button (`.wa-btn`).
3. **Category Navigation Bar (`.cat-nav`):**
   - 11 horizontal category links (`Tools`, `Paints`, `Tiles`, `Cement & Steel`, `Plumbing`, `Electrical`, `Roofing`, `Welding`, `Safety`, `Ceiling`, `All Products`), each routing to `02products.html?cat=...`.
4. **Footer (`.footer`):**
   - 4 columns: Brand & Social Links, Quick Links, 9 Product Categories, Contact & Hours + WhatsApp button, plus `.footer-bottom` (copyright & MPesa/Cash payment badges).

> **Current Shell Inconsistencies:**
> - `01index.html` and `04cart.html` currently have dead `href="#"` placeholders for `Sign In`, `Track Order`, `Account`, and `Wishlist`.
> - `01index.html` embeds its own inline `<style>` block instead of loading `assets/01css/style.css`.
> - `11paint-studio.html` uses an older header/footer markup (`.header-container`, `#cartCount`, `.main-footer`) and exposes an `Admin` link in `.top-bar`.
> - `05checkout.html` uses a distraction-free checkout header (logo + 3 trust badges, no search or category bar) and a minimal copyright footer.

---

### 4.2 Page-by-Page Section & Button Breakdown

#### 1. Homepage (`01index.html`)
Designed as a promotional landing page arranged vertically:
- **Hero Section (`.hero-section`):** Left 3-slide carousel (`#bannerSlides`, `.sl-prev` / `.sl-next` arrows, `#sliderDots`) populated from Firestore `settings/banners`; Right `.side-banners` (top promo linking to `11paint-studio.html`, bottom `#sideBanner2`).
- **Trust Strip (`.trust-strip`):** 4 static badges (Fast Local Delivery, WhatsApp Orders, MPesa Payments, Genuine Products).
- **Shop by Category (`#categories`):** 10-card `.cats-grid` linking to filtered catalog views.
- **Flash Sales (`.flash-section`):** Live countdown (`#timer-h`, `#timer-m`, `#timer-s`) + horizontal scrollable `#flashTrack` of discounted items.
- **Featured Brands (`.brands-section`):** 5 `.brand-card` links (Bosch, Duracoat, Covermatt, Maisha, Dumuzas).
- **Featured Products (`.products-section`):** `#featuredGrid` rendering up to 10 products from Firebase/`localStorage`.
- **Why Choose Us (`.why-section`):** 4 informational `.why-card` blocks.

#### 2. Product Catalog (`02products.html` + `products-listing.js`)
A two-column e-commerce catalog layout:
- **Top:** `.breadcrumb-bar` + `#activeFiltersBar` (displays removable active filter chips `#afChips` and a `Clear All` button).
- **Left Sidebar (`#plSidebar`, collapsible drawer on mobile):**
  - Category list (`#plCatList`)
  - Price Range (`#priceMin`, `#priceMax` + 4 quick-range preset buttons)
  - Brand checkboxes (`#plBrandList`)
  - Rating radio buttons (`ratingFilter`)
  - Availability checkboxes (`#fInStock`, `#fOnSale`, `#fFlash`)
  - Clear Filters button (`.pl-clear-btn`)
- **Right Main Area (`.pl-main`):**
  - Toolbar (`.pl-toolbar`): Mobile filter toggle (`#plFilterCount`), result count (`#plResultCount`), Sort dropdown (`#plSort`), Grid/List view toggle (`#viewGrid` / `#viewList`).
  - Product Grid (`#plGrid`): Renders product cards with image, badges, price, rating, **Add to Cart**, and **Wishlist** heart button.
  - Empty State (`#plEmpty`) & Pagination (`#plPagination`).

#### 3. Single Product Detail (`03product.html` + `product-detail.js`)
A 3-column desktop layout (`.pd-page`):
- **Left (`.pd-gallery`):** Main image (`#pdMainImg`) with desktop hover zoom lens (`#pdZoomLens` → `#pdZoomResult`), thumbnail strip (`#pdThumbs`), badge overlay (`#pdImgBadges`), and social share buttons (WhatsApp, Copy Link, Facebook).
- **Center/Right (`.pd-details`):**
  - Metadata: Brand, Title, Star Rating + Review Count + SKU.
  - Pricing: Current price, compare-at price, savings badge, and Flash countdown bar (`#pdFlashBar`).
  - Configuration: Stock status (`#pdStockRow`), Variant selector (`#pdVariantsGrid`), optional Coverage Calculator (`#pdCoverageCalc`: Length × Width), and Quantity stepper (`#pdQtyMinus` / `#pdQty` / `#pdQtyPlus`).
  - **Primary Action Buttons:** `Add to Cart` (`#pdAtcBtn`) and `Buy Now` (`#pdBuyBtn`).
  - **Secondary Action Buttons:** `Save to Wishlist` (`#pdWishBtn`) and `Ask on WhatsApp` (`#pdWaAsk`).
- **Below Fold:**
  - Tabbed Details (`#pdTabs`): `Description`, `Specifications` (`#pdSpecsTable`), and `Reviews` (`#pdReviewsList` + interactive star-picker review submission form).
  - Related Products (`#pdRelatedGrid`).
  - Sticky Bottom Bar (`#pdStickyBar`): Appears on scroll for quick Add to Cart / View Cart.

#### 4. Cart (`04cart.html` + `cart.js`) & Checkout (`05checkout.html` + `checkout.js`)
Both pages share a 3-step progress bar (`.checkout-steps-bar`: *1. Cart → 2. Delivery & Payment → 3. Confirmation*):
- **Cart (`04cart.html`):**
  - Left (`#cartItemsList`): Line items with thumbnail, variant, unit price, quantity `-`/`+` buttons, and Remove button.
  - Right: **Delivery Option Selector** (`Store Pickup` FREE, `Local Delivery` KES 200, `County Delivery` KES 500) + **Order Summary** (`Proceed to Checkout` button + `Order via WhatsApp` button).
- **Checkout (`05checkout.html`):**
  - **Step 1 (`#step-1`):** Customer Name, Kenyan Phone (validated by `isValidKenyanPhone()`), Delivery Location, Order Notes, and Delivery Option radios → `Continue`.
  - **Step 2 (`#step-2`):** Payment Method cards: `MPesa` (`#pm-mpesa` with `#mpesa-phone`), `Cash on Delivery/Pickup` (`#pm-cash`), or `WhatsApp Order` (`#pm-whatsapp`) → `Back` / `Review Order`.
  - **Step 3 (`#step-3`):** Read-only review of Delivery, Payment, and Line Items → `Place Order` (`.place-order-btn`).
  - **Success (`#step-success`):** Generates Order ID `MFS-XXXXXX`, saves to Firestore `orders` + `localStorage`, decrements product stock, clears cart, and renders a pre-filled WhatsApp confirmation link (`#successWaLink`).

#### 5. Account (`08account.html`), Wishlist (`09wishlist.html`), & Track Order (`10track-order.html`)
- **Account:** Logged-out view shows Sign In / Sign Up tabs (Phone + 4-digit PIN stored in `localStorage.mfsAccounts`). Logged-in view shows a sidebar + Order History (filterable by status) and Profile Editor.
- **Wishlist:** Displays saved products with sort dropdown (`#wlSort`), `Add All to Cart`, `Clear Wishlist`, and category-based product suggestions.
- **Track Order:** Search input (`#trackInput`) accepts Order ID or Phone Number, displaying a 4-step progress bar (`#tStep1`–`4`), delivery/payment details, line items, and a WhatsApp support link.

#### 6. Paint Studio (`11paint-studio.html`)
A self-contained 6-step interactive paint configurator (~96 KB, inline CSS + JS `PS` engine):
- **Left Panels (`.ps-left`):** 1. Brand (`Duracoat`, `Covermatt`, `Basco`) → 2. Surface (8 surface types) → 3. Finish → 4. Colour (search, family filters, 200+ shades, 2-colour Mixer, Saved Colours) → 5. Tin Size, Qty, Room Coverage Calculator & Primer upsells → 6. Review & Order.
- **Right Sticky Sidebar (`#summaryCard`):** Live price calculation, configuration summary, Add to Cart, and WhatsApp order buttons.

---

## 5. Admin Portal Architecture

All admin pages (`06admin.html`, `07admin-product-list.html`, `12admin-banners.html`) are protected by Firebase Auth (`MFS.auth.guard("07admin-login.html")`) and share a fixed dark sidebar (`.admin-sidebar`) + sticky topbar (`.admin-topbar`).

1. **Admin Login (`07admin-login.html`):** Centered card authenticating against Firebase Auth (`signInWithEmailAndPassword`).
2. **Orders & Analytics (`06admin.html` + `admin.js`):**
   - 4 KPI cards (Total Orders, Total Revenue, Today's Revenue, Pending Orders).
   - 7-day Revenue Bar Chart (Chart.js `#revenueChart`) + Top Sellers list.
   - Real-time Firestore `orders` table (`onSnapshot`) with search, status filter, date filter, pagination, CSV export, order detail modal (`#orderModal`), status updater, and `Clear All Orders` danger zone.
   - Customer Spend summary table.
3. **Product Manager (`07admin-product-list.html` + `admin-product-list.js`):**
   - 6 collapsible form sections: Basic Info, Pricing & Stock (with auto-discount & badge preview), 4-Slot Cloudinary Image Uploader, Key-Value Specifications Builder (with category presets), Variant Builder (**Simple** mode or **Matrix** Cartesian attribute generator with bulk stock & AI pricing), and Status/Flash Sale Toggles.
   - Live Product Catalogue table with search, category filter, quick active/flash toggles, edit, and delete.
4. **Banner Manager (`12admin-banners.html` + `admin-banners.js`):**
   - 3 tabs (`Hero Slider` 3 slides, `Side Banner`, `Brand Logos` 5 logos) uploading to Cloudinary and saving to Firestore `settings/banners`.
5. **Floating AI Assistant (`admin-ai-assist.js`):**
   - Loaded with `defer` on all 3 admin pages; injects a floating button (`#mfsAiFab`) and chat/tool drawer powered by the Groq API (`mfsGroqApiKey` in `localStorage`).

---

## 6. JavaScript Module & Data Flow

```mermaid
sequenceDiagram
    participant Browser
    participant FirebaseJS as firebase.js (window.MFS)
    participant LocalStorage
    participant Firestore
    participant PageScript as Page Script (e.g. products-listing.js)

    Browser->>FirebaseJS: DOMContentLoaded
    alt localStorage.mfsProducts exists
        FirebaseJS->>LocalStorage: Read mfsProducts
        FirebaseJS-->>PageScript: Dispatch "mfsProductsReady" immediately
        FirebaseJS->>Firestore: Silent background refresh
        Firestore-->>LocalStorage: Update mfsProducts cache
    else No local cache
        FirebaseJS->>Firestore: MFS.products.getAll() (8s timeout race)
        Firestore-->>LocalStorage: Cache mfsProducts
        FirebaseJS-->>PageScript: Dispatch "mfsProductsReady"
    end
    PageScript->>Browser: Render product cards, filters & badges
```

- **`firebase.js` (502 lines):** Exposes `window.MFS` (`auth`, `products`, `orders`, `settings`, `migrate()`). Implements a 4-tier fallback for `products.getAll()`: Firestore ordered by `createdAt desc` → Firestore unordered → `localStorage` (`mfsProducts` / `products`) → `data/products.json` (currently `[]`).
- **`core.js` (135 lines):** Global storefront helpers (`sanitize()`, `renderStars()`, `showToast()`, `updateCartCount()`, `saveCart()`, `performSearch()`, `updateStickyCart()`, `formatFullName()`, `isValidKenyanPhone()`).

---

## 7. Data Layer & Persistence

### 7.1 Firestore Schema & Indexes (`firestore.indexes.json`)
- **`products` collection** (indexed `createdAt DESC`):
  `id`, `active`, `name`, `brand`, `sku`, `category`, `unit`, `shortDesc`, `description`, `price`, `comparePrice`, `discount`, `offerText`, `stock`, `lowStock`, `images[]`, `specs[]`, `variants[]` / matrix, `featured`, `newArrival`, `bestSeller`, `flash`, `flashEndsAt`, `createdAt`, `updatedAt`.
- **`orders` collection** (indexed `createdAt DESC`, Document ID `MFS-XXXXXX`):
  `id`, `status` (`Pending`, etc.), customer & delivery details, `deliveryFee`, `paymentMethod`, `items[]`, `total`, `date`, `createdAt`, `updatedAt`.
- **`settings` collection**:
  Key-value documents `{ value, updatedAt }`. `settings/banners` stores `{ slides[], sideBanner, brands[] }`.

### 7.2 `localStorage` Keys
| Key | Used By | Purpose / Notes |
| :--- | :--- | :--- |
| `mfsProducts`, `products`, `adminProducts` | `firebase.js`, storefront & admin | Product catalog cache & fallback |
| `mfsCart` | `core.js`, `cart.js`, `checkout.js`, `products-listing.js`, `product-detail.js` | Array of cart items (`qty`, price, variant) |
| `deliveryFee`, `deliveryType` | `cart.js`, `checkout.js` | Selected delivery tier between cart and checkout |
| `mfsWishlist` | `products-listing.js`, `product-detail.js`, `wishlist.js` | **Mismatch:** `products-listing.js` stores full objects; `product-detail.js` & `wishlist.js` store IDs |
| `mfsUser`, `mfsAccounts` | `account.js`, `track-order.js` | Customer phone+PIN accounts & active session |
| `orders` | `firebase.js`, `checkout.js`, `admin.js`, `account.js`, `track-order.js` | Local order mirror & fallback |
| `adminLoggedIn`, `adminEmail` | `firebase.js`, `admin*.js` | Admin session state |
| `mfsCloudName`, `mfsUploadPreset`, `mfsGroqApiKey` | `admin-product-list.js`, `admin-banners.js`, `admin-ai-assist.js` | Admin third-party API configuration |

---

## 8. CSS & Design System

- **Storefront (`assets/01css/style.css` — 126 KB, 2,577 lines):**
  - Tokens: `--brand: #ff6600`, `--brand-dark: #e05500`, `--brand-light: #fff3eb`, `--black: #111`, `--dark: #222`, `--gray: #666`, `--light: #f5f5f5`, `--border: #e8e8e8`, `--danger: #e53935`, `--font: 'Inter', sans-serif`.
  - Layout: `max-width: 1280px` containers using CSS Grid & Flexbox across breakpoints (`1100px`, `900px`, `768px`, `480px`).
- **Admin (`assets/01css/admin.css` — 31.7 KB, 756 lines):**
  - Tokens: `--sidebar-bg: #0d1117`, `--sidebar-w: 248px`, `--brand: #ff6600`, `--bg: #f7f8fc`, `--surface: #ffffff`, `--font-head: 'Plus Jakarta Sans'`, `--font-body: 'DM Sans'`.

---

## 9. Known Technical Debt & Optimization Roadmap

The current MVP works end-to-end, but has several areas targeted for cleanup and product-focused optimization:

1. **Remove AI-Generated Emojis:** Unicode emojis (`🎨`, `🔧`, `⚡`, `✅`, `⚠️`, `🛒`, `❤️`, `🤖`, etc.) are embedded across HTML headings/categories (`01index.html`, `11paint-studio.html`, admin pages) and JS toast/log strings. Replace with clean **FontAwesome `6.5.0` icons** or plain text.
2. **Remove Noise & Legacy Scripts:**
   - Remove or decouple `admin-ai-assist.js` (954 lines) and AI matrix buttons if focusing on core hardware operations.
   - Remove legacy `admin-auth.js` (hardcoded credentials) since Firebase Auth is active.
   - Fix minor HTML bugs: stray `>` in `01index.html` (line 330), duplicate `id` on `#tab-reviews` in `03product.html` (line 267), duplicate `display` style on `#badge-preview` in `07admin-product-list.html` (line 198), and duplicate `'Gate / Grille'` key in `11paint-studio.html` (`BASCO_FINISHES`).
3. **Unify Storefront Shell & CSS:**
   - Move `01index.html` off inline `<style>` onto `assets/01css/style.css` for consistent styling and browser caching.
   - Fix dead `href="#"` header links in `01index.html` and `04cart.html`.
   - Align `11paint-studio.html` header/footer with the rest of the storefront.
4. **Product Focus & Smoothness:**
   - Standardize `mfsWishlist` format (IDs vs objects) across `products-listing.js`, `product-detail.js`, and `wishlist.js`.
   - Align `core.js` cart expiry check (`cart` vs `mfsCart`).
   - Eliminate empty `src=""` hero image flashes on `01index.html` and optimize large local images (`shs22.jpg` 103 KB, `poa tanks.jpg` 95 KB, `nails.jpg` 77 KB).
