/* ============================================================
   MFS HARDWARE — FIREBASE INTEGRATION
   File: assets/02js/firebase.js
   Load this on EVERY page, BEFORE all other JS files.

   What this file does:
   - Connects to Firebase using your project keys
   - Replaces localStorage for products and orders
   - Handles secure admin login / logout
   - Keeps cart and wishlist in localStorage (correct — per device)
   - Exposes a global MFS object all other JS files can call
   ============================================================ */

// ── FIREBASE SDK (loaded from CDN — no npm needed) ──────────
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// ── YOUR FIREBASE CONFIG ─────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyD1BfK4HfRDUp7_eNIzjQH_j96jOEt9tSY",
  authDomain: "mfs-hardware.firebaseapp.com",
  projectId: "mfs-hardware",
  storageBucket: "mfs-hardware.firebasestorage.app",
  messagingSenderId: "357971708068",
  appId: "1:357971708068:web:a04b8e616bb92cc1ed7e31"
};

// ── INITIALISE ───────────────────────────────────────────────
const app       = initializeApp(firebaseConfig);
const db        = getFirestore(app);
const auth      = getAuth(app);

// ── COLLECTION NAMES ─────────────────────────────────────────
const COL_PRODUCTS  = "products";
const COL_ORDERS    = "orders";
const COL_SETTINGS  = "settings";
const COL_CUSTOMERS = "customers";

/* ============================================================
   MFS — GLOBAL API
   All pages call MFS.products.getAll(), MFS.orders.save() etc.
   ============================================================ */
window.MFS = {

  /* ----------------------------------------------------------
     AUTH — Admin login / logout / guard
  ---------------------------------------------------------- */
  auth: {

    // Returns the currently signed-in Firebase user, or null
    currentUser() {
      return auth.currentUser;
    },

    // Sign in with email + password (used on admin login page)
    async login(email, password) {
      try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        // Keep a flag so non-Firebase pages can check quickly
        localStorage.setItem("adminLoggedIn", "true");
        localStorage.setItem("adminEmail", result.user.email);
        return { ok: true, user: result.user };
      } catch (err) {
        console.error("Login error:", err.code);
        const messages = {
          "auth/wrong-password":   "Wrong password. Try again.",
          "auth/user-not-found":   "No admin account found with that email.",
          "auth/invalid-email":    "Please enter a valid email address.",
          "auth/too-many-requests":"Too many failed attempts. Try again later.",
          "auth/invalid-credential": "Wrong email or password."
        };
        return { ok: false, error: messages[err.code] || "Login failed. Check your details." };
      }
    },

    // Sign out
    async logout() {
      await signOut(auth);
      localStorage.removeItem("adminLoggedIn");
      localStorage.removeItem("adminEmail");
      window.location.href = "07admin-login.html";
    },

    // Call this at the top of every admin page
    // Redirects to login if not signed in
    guard(redirectTo = "07admin-login.html") {
      return new Promise(resolve => {
        const unsub = onAuthStateChanged(auth, user => {
          unsub();
          if (user) {
            localStorage.setItem("adminLoggedIn", "true");
            resolve(user);
          } else {
            localStorage.removeItem("adminLoggedIn");
            window.location.href = redirectTo;
          }
        });
      });
    },

    // Listen for auth state changes (useful for UI updates)
    onChange(callback) {
      return onAuthStateChanged(auth, callback);
    },

    // Check if admin is logged in (fast local check)
    isLoggedIn() {
      return !!auth.currentUser || localStorage.getItem("adminLoggedIn") === "true";
    }
  },

  /* ----------------------------------------------------------
     PRODUCTS — Firestore CRUD
     Replaces: localStorage.getItem("products")
               localStorage.setItem("products", ...)
  ---------------------------------------------------------- */
  products: {

    // Get all active products (used by storefront pages)
    async getAll() {
      // TRY 1: Firestore with orderBy createdAt
      try {
        const snap = await getDocs(
          query(collection(db, COL_PRODUCTS), orderBy("createdAt", "desc"))
        );
        const products = [];
        snap.forEach(d => products.push({ id: d.id, ...d.data() }));
        if (products.length) {
          // Normalize: treat missing active field as active:true
          products.forEach(function(p) { if (p.active === undefined || p.active === null) p.active = true; });
          window.allProducts = products;
          localStorage.setItem("mfsProducts", JSON.stringify(products));
          return products;
        }
      } catch (err) {
        console.warn("products.getAll (ordered) failed:", err.message);
      }

      // TRY 2: Firestore WITHOUT orderBy (works even without index)
      try {
        const snap2 = await getDocs(collection(db, COL_PRODUCTS));
        const products = [];
        snap2.forEach(d => products.push({ id: d.id, ...d.data() }));
        if (products.length) {
          window.allProducts = products;
          localStorage.setItem("mfsProducts", JSON.stringify(products));
          return products;
        }
      } catch (err2) {
        console.warn("products.getAll (unordered) failed:", err2.message);
      }

      // TRY 3: localStorage cache (last successful Firebase load)
      const cached = localStorage.getItem("mfsProducts") || localStorage.getItem("products");
      if (cached) {
        try {
          const products = JSON.parse(cached);
          if (products.length) {
            window.allProducts = products;
            return products;
          }
        } catch(e) {}
      }

      // TRY 4: products.json fallback (always works, no Firebase needed)
      try {
        const res = await fetch("data/products.json");
        const products = await res.json();
        window.allProducts = products;
        return products;
      } catch(e) {
        console.warn("products.json fallback failed:", e.message);
      }

      return [];
    },

    // Get a single product by Firestore document ID
    async getById(id) {
      try {
        const snap = await getDoc(doc(db, COL_PRODUCTS, id));
        if (snap.exists()) return { id: snap.id, ...snap.data() };
        return null;
      } catch (err) {
        console.error("products.getById error:", err);
        // Fallback
        const all = JSON.parse(localStorage.getItem("mfsProducts") || localStorage.getItem("products") || "[]");
        return all.find(p => String(p.id) === String(id)) || null;
      }
    },

    // Save a new product (admin only)
    async add(productData) {
      try {
        const data = {
          ...productData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          active: true
        };
        const ref = await addDoc(collection(db, COL_PRODUCTS), data);
        return { ok: true, id: ref.id };
      } catch (err) {
        console.error("products.add error:", err);
        return { ok: false, error: err.message };
      }
    },

    // Update an existing product (admin only)
    async update(id, productData) {
      try {
        const data = { ...productData, updatedAt: serverTimestamp() };
        await updateDoc(doc(db, COL_PRODUCTS, id), data);
        return { ok: true };
      } catch (err) {
        console.error("products.update error:", err);
        return { ok: false, error: err.message };
      }
    },

    // Delete a product (admin only)
    async delete(id) {
      try {
        await deleteDoc(doc(db, COL_PRODUCTS, id));
        return { ok: true };
      } catch (err) {
        console.error("products.delete error:", err);
        return { ok: false, error: err.message };
      }
    },

    // Toggle active/inactive without deleting (admin only)
    async toggleActive(id, currentStatus) {
      return this.update(id, { active: !currentStatus });
    },

    // Live listener — auto-updates page when products change in Firebase
    // Usage: MFS.products.listen(products => renderProducts(products))
    listen(callback) {
      return onSnapshot(
        query(collection(db, COL_PRODUCTS), orderBy("createdAt", "desc")),
        snap => {
          const products = [];
          snap.forEach(d => products.push({ id: d.id, ...d.data() }));
          window.allProducts = products;
          callback(products);
        },
        err => console.error("products.listen error:", err)
      );
    },

    // Migrate existing localStorage products to Firestore (run once)
    async migrateFromLocalStorage() {
      const local = JSON.parse(localStorage.getItem("products") || "[]");
      if (!local.length) return { ok: true, migrated: 0 };
      let count = 0;
      for (const product of local) {
        const { id, ...data } = product;
        try {
          await setDoc(doc(db, COL_PRODUCTS, id), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          count++;
        } catch (err) {
          console.error("Migrate error for", id, err);
        }
      }
      return { ok: true, migrated: count };
    }
  },

  /* ----------------------------------------------------------
     ORDERS — Firestore CRUD
     Replaces: localStorage.getItem("orders")
               localStorage.setItem("orders", ...)
  ---------------------------------------------------------- */
  orders: {

    // Save a new order (called from checkout page)
    async save(orderData) {
      try {
        // Generate MFS order ID
        const orderId = "MFS-" + Math.random().toString(36).substr(2,6).toUpperCase();
        const data = {
          ...orderData,
          id: orderId,
          status: "Pending",
          createdAt: serverTimestamp(),
          date: new Date().toISOString()
        };
        // Use orderId as document ID so it's easy to look up
        await setDoc(doc(db, COL_ORDERS, orderId), data);
        return { ok: true, orderId };
      } catch (err) {
        console.error("orders.save error:", err);
        // Fallback — save to localStorage so order isn't lost
        const fallback = JSON.parse(localStorage.getItem("orders") || "[]");
        const orderId = "MFS-" + Math.random().toString(36).substr(2,6).toUpperCase();
        fallback.unshift({ ...orderData, id: orderId, status: "Pending", date: new Date().toISOString() });
        localStorage.setItem("orders", JSON.stringify(fallback));
        return { ok: true, orderId, offline: true };
      }
    },

    // Get all orders (admin dashboard)
    async getAll() {
      try {
        const snap = await getDocs(
          query(collection(db, COL_ORDERS), orderBy("createdAt", "desc"))
        );
        const orders = [];
        snap.forEach(d => orders.push({ id: d.id, ...d.data() }));
        return orders;
      } catch (err) {
        console.error("orders.getAll error:", err);
        return JSON.parse(localStorage.getItem("orders") || "[]");
      }
    },

    // Get a single order by ID (used on track-order page)
    async getById(orderId) {
      try {
        const snap = await getDoc(doc(db, COL_ORDERS, orderId));
        if (snap.exists()) return { id: snap.id, ...snap.data() };
        return null;
      } catch (err) {
        console.error("orders.getById error:", err);
        const all = JSON.parse(localStorage.getItem("orders") || "[]");
        return all.find(o => o.id === orderId) || null;
      }
    },

    // Update order status (admin only: Pending → Processing → Delivered)
    async updateStatus(orderId, status) {
      try {
        await updateDoc(doc(db, COL_ORDERS, orderId), {
          status,
          updatedAt: serverTimestamp()
        });
        return { ok: true };
      } catch (err) {
        console.error("orders.updateStatus error:", err);
        return { ok: false, error: err.message };
      }
    },

    // Live listener for admin dashboard (real-time new orders)
    listen(callback) {
      return onSnapshot(
        query(collection(db, COL_ORDERS), orderBy("createdAt", "desc")),
        snap => {
          const orders = [];
          snap.forEach(d => orders.push({ id: d.id, ...d.data() }));
          callback(orders);
        },
        err => console.error("orders.listen error:", err)
      );
    },

    // Migrate existing localStorage orders to Firestore (run once)
    async migrateFromLocalStorage() {
      const local = JSON.parse(localStorage.getItem("orders") || "[]");
      if (!local.length) return { ok: true, migrated: 0 };
      let count = 0;
      for (const order of local) {
        try {
          await setDoc(doc(db, COL_ORDERS, order.id), {
            ...order,
            createdAt: serverTimestamp()
          });
          count++;
        } catch (err) {
          console.error("Migrate order error:", order.id, err);
        }
      }
      return { ok: true, migrated: count };
    }
  },

  /* ----------------------------------------------------------
     CUSTOMERS — CRM Firestore CRUD & Subscription
  ---------------------------------------------------------- */
  customers: {

    normalizePhone(raw) {
      let clean = String(raw || "").replace(/\D/g, "");
      if (clean.startsWith("254") && clean.length >= 12) clean = "0" + clean.slice(3, 12);
      else if ((clean.startsWith("7") || clean.startsWith("1")) && clean.length === 9) clean = "0" + clean;
      return clean;
    },

    async subscribe(customerData) {
      const phone = this.normalizePhone(customerData.phone);
      if (!phone) return { ok: false, error: "Valid Kenyan phone required" };

      const payload = {
        phone,
        name: (customerData.name || "").trim() || "MFS Client",
        email: (customerData.email || "").trim().toLowerCase(),
        location: (customerData.location || "").trim(),
        segment: customerData.segment || "diy",
        optInWhatsApp: customerData.optInWhatsApp !== false,
        optInEmail: customerData.optInEmail !== false,
        source: customerData.source || "qr_subscribe",
        notes: customerData.notes || "",
        updatedAt: serverTimestamp()
      };

      const local = JSON.parse(localStorage.getItem("mfsCustomers") || "[]");
      const idx = local.findIndex(c => c.phone === phone);
      const mergedLocal = {
        ...(idx > -1 ? local[idx] : { totalOrders: 0, totalSpend: 0, createdAt: new Date().toISOString() }),
        ...payload,
        totalOrders: (idx > -1 ? (local[idx].totalOrders || 0) : 0) + (customerData.addOrderSpend ? 1 : 0),
        totalSpend: (idx > -1 ? (local[idx].totalSpend || 0) : 0) + (Number(customerData.addOrderSpend) || 0),
        lastOrderAt: customerData.addOrderSpend ? new Date().toISOString() : (idx > -1 ? local[idx].lastOrderAt : null),
        updatedAt: new Date().toISOString()
      };
      if (idx > -1) local[idx] = mergedLocal; else local.unshift(mergedLocal);
      localStorage.setItem("mfsCustomers", JSON.stringify(local));

      try {
        const ref = doc(db, COL_CUSTOMERS, phone);
        const snap = await getDoc(ref);
        const existing = snap.exists() ? snap.data() : {};
        const docData = {
          ...existing,
          ...payload,
          totalOrders: (existing.totalOrders || 0) + (customerData.addOrderSpend ? 1 : 0),
          totalSpend: (existing.totalSpend || 0) + (Number(customerData.addOrderSpend) || 0),
          lastOrderAt: customerData.addOrderSpend ? new Date().toISOString() : (existing.lastOrderAt || null),
          createdAt: existing.createdAt || serverTimestamp()
        };
        await setDoc(ref, docData, { merge: true });
        return { ok: true, phone, customer: docData };
      } catch (err) {
        console.warn("customers.subscribe Firestore fallback:", err.message);
        return { ok: true, phone, offline: true, customer: mergedLocal };
      }
    },

    async getAll() {
      try {
        const snap = await getDocs(collection(db, COL_CUSTOMERS));
        const list = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));
        if (list.length) {
          localStorage.setItem("mfsCustomers", JSON.stringify(list));
          return list;
        }
      } catch (err) {
        console.warn("customers.getAll failed:", err.message);
      }
      return JSON.parse(localStorage.getItem("mfsCustomers") || "[]");
    },

    async update(phone, updates) {
      const id = this.normalizePhone(phone);
      try {
        await updateDoc(doc(db, COL_CUSTOMERS, id), { ...updates, updatedAt: serverTimestamp() });
        return { ok: true };
      } catch (err) {
        console.error("customers.update error:", err);
        return { ok: false, error: err.message };
      }
    },

    async syncFromOrders(ordersList) {
      const orders = Array.isArray(ordersList) ? ordersList : await window.MFS.orders.getAll();
      const map = {};
      orders.forEach(o => {
        const phone = this.normalizePhone(o.phone);
        if (!phone) return;
        if (!map[phone]) {
          map[phone] = {
            phone,
            name: o.name || "MFS Client",
            email: o.email || "",
            location: o.location || "",
            segment: "diy",
            totalOrders: 0,
            totalSpend: 0,
            lastOrderAt: null,
            optInWhatsApp: true,
            optInEmail: Boolean(o.email),
            source: "order_sync"
          };
        }
        map[phone].totalOrders += 1;
        map[phone].totalSpend += Number(o.total) || 0;
        if (o.name && map[phone].name === "MFS Client") map[phone].name = o.name;
        if (o.location && !map[phone].location) map[phone].location = o.location;
        if (map[phone].totalOrders >= 3 || map[phone].totalSpend >= 25000) map[phone].segment = "contractor";
        map[phone].lastOrderAt = o.date || new Date().toISOString();
      });

      const entries = Object.values(map);
      for (const c of entries) {
        try {
          await setDoc(doc(db, COL_CUSTOMERS, c.phone), {
            ...c,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          }, { merge: true });
        } catch (e) {
          console.warn("syncFromOrders skip:", c.phone, e.message);
        }
      }
      localStorage.setItem("mfsCustomers", JSON.stringify(entries));
      return { ok: true, synced: entries.length };
    }
  },

  /* ----------------------------------------------------------
     SETTINGS — Store-wide config in Firestore
     e.g. delivery fee, WhatsApp number, flash sale toggle
  ---------------------------------------------------------- */
  settings: {

    async get(key) {
      try {
        const snap = await getDoc(doc(db, COL_SETTINGS, key));
        return snap.exists() ? snap.data().value : null;
      } catch (err) {
        console.error("settings.get error:", err);
        return null;
      }
    },

    async set(key, value) {
      try {
        await setDoc(doc(db, COL_SETTINGS, key), { value, updatedAt: serverTimestamp() });
        return { ok: true };
      } catch (err) {
        console.error("settings.set error:", err);
        return { ok: false, error: err.message };
      }
    }
  },

  /* ----------------------------------------------------------
     MIGRATE — One-click migration of all localStorage data
     Open browser console and type: MFS.migrate()
  ---------------------------------------------------------- */
  async migrate() {
    console.log("🔄 Starting MFS localStorage → Firestore migration...");
    const p = await this.products.migrateFromLocalStorage();
    console.log(`✅ Products migrated: ${p.migrated}`);
    const o = await this.orders.migrateFromLocalStorage();
    console.log(`✅ Orders migrated: ${o.migrated}`);
    console.log("🎉 Migration complete! Your data is now in Firebase.");
    return { products: p.migrated, orders: o.migrated };
  }
};

// ── AUTO-LOAD PRODUCTS — CACHE FIRST, FIREBASE SECOND ────────
// Strategy: serve cached products INSTANTLY, then refresh from Firebase silently.
// This means pages load fast even on slow connections.
document.addEventListener("DOMContentLoaded", async () => {
  if (typeof window.allProducts === "undefined") window.allProducts = [];

  function fireReady(products) {
    // Normalize active field
    products = products.map(p => {
      if (p.active === undefined || p.active === null) p.active = true;
      return p;
    });
    window.allProducts = products;
    document.dispatchEvent(new CustomEvent("mfsProductsReady", { detail: products }));
  }

  // STEP 1: Serve cache IMMEDIATELY (zero wait)
  const cached = localStorage.getItem("mfsProducts");
  if (cached) {
    try {
      const cachedProducts = JSON.parse(cached);
      if (cachedProducts.length) {
        fireReady(cachedProducts);
        // Still fetch from Firebase in background to update cache silently
        MFS.products.getAll().then(fresh => {
          if (fresh.length) {
            localStorage.setItem("mfsProducts", JSON.stringify(fresh));
            window.allProducts = fresh.map(p => {
              if (p.active === undefined || p.active === null) p.active = true;
              return p;
            });
          }
        }).catch(() => {});
        return; // Page already has products — done
      }
    } catch(e) {}
  }

  // STEP 2: No cache — fetch from Firebase with 8 second timeout
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error("timeout")), 8000)
  );

  try {
    const products = await Promise.race([MFS.products.getAll(), timeout]);
    if (products.length) {
      localStorage.setItem("mfsProducts", JSON.stringify(products));
      fireReady(products);
    } else {
      throw new Error("empty");
    }
  } catch (e) {
    // STEP 3: Firebase failed/slow — fire with empty so pages don't hang
    console.warn("Firebase slow/offline — using fallback");
    fireReady([]);
  }
});

console.log("🔥 MFS Firebase connected — Project: mfs-hardware");