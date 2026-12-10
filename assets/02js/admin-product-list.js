/* ============================================================
   MFS HARDWARE — admin-product-list.js  (Professional v2)
   Full product management: brand, SKU, unit, images,
   specs, variants, tags — all saved to Firebase Firestore
   ============================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, doc, setDoc, updateDoc, deleteDoc, query, orderBy, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyD1BfK4HfRDUp7_eNIzjQH_j96jOEt9tSY",
  authDomain: "mfs-hardware.firebaseapp.com",
  projectId: "mfs-hardware",
  storageBucket: "mfs-hardware.firebasestorage.app",
  messagingSenderId: "357971708068",
  appId: "1:357971708068:web:a04b8e616bb92cc1ed7e31"
};
const app  = initializeApp(firebaseConfig);
const db   = getFirestore(app);
const auth = getAuth(app);

// ── CLOUDINARY SETUP ──────────────────────────────────────────
let cloudName   = localStorage.getItem("mfsCloudName")   || "";
let uploadPreset = localStorage.getItem("mfsUploadPreset") || "mfs_products";

window.saveCloudName = function() {
  cloudName    = document.getElementById("cloudinary-cloud-name")?.value.trim() || "";
  uploadPreset = document.getElementById("cloudinary-preset")?.value.trim() || "mfs_products";
  localStorage.setItem("mfsCloudName", cloudName);
  localStorage.setItem("mfsUploadPreset", uploadPreset);
};

window.testCloudinary = function() {
  saveCloudName();
  const status = document.getElementById("cloud-status");
  if (!cloudName) { if(status) status.innerHTML = '<span style="color:#e53935">⚠ Enter your Cloud Name first</span>'; return; }
  if(status) status.innerHTML = '<span style="color:#2e7d32">✅ Saved! Cloud: <strong>' + cloudName + '</strong> | Preset: <strong>' + uploadPreset + '</strong></span>';
  document.getElementById("cloudinary-setup-banner").style.background = "#f0fdf4";
  document.getElementById("cloudinary-setup-banner").style.borderColor = "#86efac";
};

// Restore saved cloud name on page load
function restoreCloudConfig() {
  const nameEl   = document.getElementById("cloudinary-cloud-name");
  const presetEl = document.getElementById("cloudinary-preset");
  if (nameEl && cloudName)    nameEl.value    = cloudName;
  if (presetEl && uploadPreset) presetEl.value = uploadPreset;
  if (cloudName) {
    const status = document.getElementById("cloud-status");
    if(status) status.innerHTML = '<span style="color:#2e7d32">✅ Cloud: <strong>' + cloudName + '</strong> | Preset: <strong>' + uploadPreset + '</strong></span>';
    const banner = document.getElementById("cloudinary-setup-banner");
    if(banner) { banner.style.background="#f0fdf4"; banner.style.borderColor="#86efac"; }
  }
}

// Open Cloudinary Upload Widget for slot i (0–3)
// Single reusable widget instance — avoids slot confusion on repeated opens
let _cldWidget     = null;
let _cldSlotIndex  = 0;

function buildCldWidget() {
  if (typeof cloudinary === "undefined") return null;
  return cloudinary.createUploadWidget({
    cloudName:    cloudName,
    uploadPreset: uploadPreset,
    folder:       "mfs_hardware",
    sources:      ["local", "camera", "url"],
    multiple:     false,
    maxFileSize:  5000000,
    cropping:     true,
    croppingAspectRatio: 1,
    showSkipCropButton: true,
    styles: {
      palette: { window: "#FFFFFF", sourceBg: "#F5F5F5", windowBorder: "#FF6600",
                 tabIcon: "#FF6600", inactiveTabIcon: "#888", menuIcons: "#FF6600",
                 link: "#FF6600", action: "#FF6600", inProgress: "#FF6600",
                 complete: "#2E7D32", error: "#E53935", textDark: "#111", textLight: "#FFF" },
      fonts: { default: null, "'Inter', sans-serif": { url: "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap", active: true } }
    }
  }, function(error, result) {
    if (error) {
      // Surface the real Cloudinary error so admin can see it
      const msg = error.message || error.statusText || JSON.stringify(error);
      toast("❌ Cloudinary: " + msg);
      console.error("Cloudinary upload error:", error);
      return;
    }
    if (result && result.event === "success") {
      const url = result.info.secure_url;
      const input = document.getElementById(`img${_cldSlotIndex}`);
      if (input) {
        input.value = url;
        input.classList.add("cld-url-filled");
        previewImg(_cldSlotIndex);
      }
      toast(`✅ Image ${_cldSlotIndex + 1} uploaded!`);
      _cldWidget.close();
    }
  });
}

window.openCloudinary = function(slotIndex) {
  if (!cloudName) {
    toast("⚠️ Enter your Cloudinary Cloud Name first (Images section)");
    document.getElementById("sec-images")?.classList.remove("collapsed");
    document.getElementById("cloudinary-cloud-name")?.focus();
    return;
  }
  if (typeof cloudinary === "undefined") {
    toast("⚠️ Cloudinary widget not loaded. Check internet connection.");
    return;
  }
  // Always destroy and rebuild — fixes slot index getting stuck on wrong image
  if (_cldWidget) { try { _cldWidget.destroy(); } catch(e){} _cldWidget = null; }
  _cldSlotIndex = slotIndex;
  _cldWidget = cloudinary.createUploadWidget({
    cloudName:    cloudName,
    uploadPreset: uploadPreset,
    folder:       "mfs_hardware",
    sources:      ["local", "camera", "url"],
    multiple:     false,
    maxFileSize:  5000000,
    cropping:     true,
    croppingAspectRatio: 1,
    showSkipCropButton: true,
    styles: {
      palette: { window:"#FFFFFF", sourceBg:"#F5F5F5", windowBorder:"#FF6600",
                 tabIcon:"#FF6600", inactiveTabIcon:"#888", menuIcons:"#FF6600",
                 link:"#FF6600", action:"#FF6600", inProgress:"#FF6600",
                 complete:"#2E7D32", error:"#E53935", textDark:"#111", textLight:"#FFF" }
    }
  }, function(error, result) {
    if (error) {
      const msg = error.message || error.statusText || JSON.stringify(error);
      toast("❌ Cloudinary: " + msg);
      console.error("Cloudinary upload error:", error);
      return;
    }
    if (result && result.event === "success") {
      const url = result.info.secure_url;
      const input = document.getElementById(`img${_cldSlotIndex}`);
      if (input) {
        input.value = url;
        input.classList.add("cld-url-filled");
        previewImg(_cldSlotIndex);
      }
      toast(`✅ Image ${_cldSlotIndex + 1} uploaded!`);
      _cldWidget.close();
    }
  });
  _cldWidget.open();
};


onAuthStateChanged(auth, user => {
  if (!user) { localStorage.removeItem("adminLoggedIn"); window.location.href = "07admin-login.html"; }
  else { localStorage.setItem("adminLoggedIn", "true"); const el=document.getElementById("adminEmailDisplay"); if(el) el.textContent=user.email; initProductList(); }
});

window.adminLogout = async function() {
  if (confirm("Sign out?")) { await signOut(auth); window.location.href = "07admin-login.html"; }
};

// ── STATE ────────────────────────────────────────────────────
let allProducts = [];
let editingId   = null;
let tags        = { active: true, featured: false, newArrival: false, bestSeller: false, flash: false };
let specCount   = 0;
let variantCount = 0;

// ── INIT ─────────────────────────────────────────────────────
function initProductList() {
  restoreCloudConfig();

  // TRY 1: with orderBy createdAt (needs Firestore index)
  const unsubscribe = onSnapshot(
    query(collection(db, "products"), orderBy("createdAt", "desc")),
    snap => {
      allProducts = [];
      snap.forEach(d => allProducts.push({ id: d.id, ...d.data() }));
      localStorage.setItem("mfsProducts", JSON.stringify(allProducts));
      localStorage.setItem("adminProducts", JSON.stringify(allProducts));
      renderTable();
    },
    err => {
      console.warn("Ordered query failed, trying without orderBy:", err.message);
      unsubscribe && unsubscribe();

      // TRY 2: without orderBy (always works)
      onSnapshot(collection(db, "products"), snap => {
        allProducts = [];
        snap.forEach(d => allProducts.push({ id: d.id, ...d.data() }));
        // Sort manually by createdAt
        allProducts.sort((a, b) => {
          const ta = a.createdAt?.seconds || a.createdAt || 0;
          const tb = b.createdAt?.seconds || b.createdAt || 0;
          return tb - ta;
        });
        localStorage.setItem("mfsProducts", JSON.stringify(allProducts));
        localStorage.setItem("adminProducts", JSON.stringify(allProducts));
        renderTable();
      }, err2 => {
        console.error("Products listener failed:", err2);
        // TRY 3: localStorage cache
        allProducts = JSON.parse(
          localStorage.getItem("mfsProducts") ||
          localStorage.getItem("adminProducts") || "[]"
        );
        renderTable();
      });
    }
  );

  // Start with active toggled ON
  setToggle('active', true);
}

// ── RENDER TABLE ─────────────────────────────────────────────
window.renderTable = function() {
  const tbody  = document.getElementById("admin-products");
  const search = document.getElementById("admin-search")?.value.toLowerCase() || "";
  const cat    = document.getElementById("cat-filter")?.value || "";
  const badge  = document.getElementById("prod-count-badge");

  const filtered = allProducts.filter(p => {
    const m = !search || (p.name||"").toLowerCase().includes(search) || (p.sku||"").toLowerCase().includes(search) || (p.brand||"").toLowerCase().includes(search);
    const c = !cat || p.category === cat;
    return m && c;
  });

  if (badge) badge.textContent = filtered.length;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-empty-state"><i class="fa fa-box-open"></i><strong>No products found</strong><span style="font-size:12px;display:block">Add your first product using the form above</span></td></tr>`;
    return;
  }

  const stockClass = s => s <= 0 ? "out" : s <= 5 ? "low" : "ok";
  const stockLabel = (p) => {
    const s = p.stock ?? p.baseStock ?? 0;
    if (s <= 0) return `<span class="stock-cell out"><i class="fa fa-times-circle"></i> Out of Stock</span>`;
    if (s <= (p.lowStockAlert || 5)) return `<span class="stock-cell low"><i class="fa fa-exclamation-triangle"></i> Low (${s})</span>`;
    return `<span class="stock-cell ok"><i class="fa fa-check-circle"></i> ${s}</span>`;
  };

  tbody.innerHTML = filtered.map(p => {
    const price = Number(p.price || 0);
    const disc  = Number(p.discount || 0);
    const imgs  = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    const thumb = imgs[0] || "";
    const tags  = [];
    if (p.flash) tags.push(`<span class="flash-badge">⚡ Flash</span>`);
    if (p.featured) tags.push(`<span style="background:#fff3e0;color:#e65100;font-size:11px;font-weight:700;padding:2px 7px;border-radius:4px">⭐ Featured</span>`);
    if (p.newArrival) tags.push(`<span style="background:#f3e5f5;color:#7b1fa2;font-size:11px;font-weight:700;padding:2px 7px;border-radius:4px">✨ New</span>`);
    if (p.bestSeller) tags.push(`<span style="background:#e3f2fd;color:#1565c0;font-size:11px;font-weight:700;padding:2px 7px;border-radius:4px">🏆 Best</span>`);

    return `<tr>
      <td>
        <div class="prod-thumb-cell">
          ${thumb ? `<img src="${thumb}" alt="${p.name}" onerror="this.style.display='none'">` : `<div style="width:44px;height:44px;background:#f5f5f5;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#ddd"><i class="fa fa-image"></i></div>`}
          <div class="prod-name-info">
            <strong title="${p.name}">${p.name}</strong>
            ${p.brand ? `<span class="prod-brand">${p.brand}</span>` : ""}
            ${p.sku ? `<span class="prod-sku">${p.sku}</span>` : ""}
          </div>
        </div>
      </td>
      <td>
        <strong style="color:#e53935">KES ${price.toLocaleString()}</strong>
        ${disc ? `<br><small style="color:#888;text-decoration:line-through">KES ${Math.round(price / (1 - disc/100)).toLocaleString()}</small>` : ""}
        ${disc ? `<span style="background:#fce4ec;color:#c62828;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;margin-left:4px">-${disc}%</span>` : ""}
      </td>
      <td><span style="font-size:12px;background:#f5f5f5;padding:3px 8px;border-radius:5px;font-weight:600">${p.category || "—"}</span></td>
      <td>${stockLabel(p)}</td>
      <td><div style="display:flex;flex-wrap:wrap;gap:4px">${tags.join("") || "<span style='color:#aaa;font-size:12px'>—</span>"}</div></td>
      <td><span class="status-dot ${p.active===false ? "inactive" : "active"}">${p.active===false ? "⏸ Disabled" : "✓ Active"}</span></td>
      <td style="white-space:nowrap">
        <button onclick="editProduct('${p.id}')" style="background:#2196f3;color:#fff;border:none;border-radius:7px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:700;margin:2px"><i class="fa fa-pen"></i> Edit</button>
        <button onclick="toggleFlash('${p.id}')" style="background:${p.flash?'#888':'#ff9800'};color:#fff;border:none;border-radius:7px;padding:6px 10px;cursor:pointer;font-size:12px;margin:2px" title="${p.flash?'Remove Flash':'Add Flash'}"><i class="fa fa-bolt"></i></button>
        <button onclick="toggleActive('${p.id}')" style="background:${p.active===false?'#4caf50':'#607d8b'};color:#fff;border:none;border-radius:7px;padding:6px 10px;cursor:pointer;font-size:12px;margin:2px" title="${p.active===false?'Enable':'Disable'}"><i class="fa fa-${p.active===false?'eye':'eye-slash'}"></i></button>
        <button onclick="deleteProduct('${p.id}')" style="background:#f44336;color:#fff;border:none;border-radius:7px;padding:6px 10px;cursor:pointer;font-size:12px;margin:2px" title="Delete"><i class="fa fa-trash"></i></button>
      </td>
    </tr>`;
  }).join("");
};

// ── SAVE PRODUCT ─────────────────────────────────────────────
window.saveProduct = async function() {
  const name     = val("p-name");
  const brand    = val("p-brand");
  const sku      = val("p-sku") || autoGenerateSKU();
  const category = val("p-category");
  const unit     = val("p-unit");
  const shortDesc = val("p-short-desc");
  const description = val("p-description");
  const price    = Number(document.getElementById("p-price")?.value) || 0;
  const comparePrice = Number(document.getElementById("p-compare-price")?.value) || 0;
  const discount = comparePrice && price ? Math.round((1 - price/comparePrice)*100) : (Number(document.getElementById("p-discount")?.value) || 0);
  const offerText = val("p-offerText");
  const stock    = parseInt(document.getElementById("p-stock")?.value) || 0;
  const lowStockAlert = parseInt(document.getElementById("p-low-stock")?.value) || 5;
  const flashHours = Number(document.getElementById("p-flash-hours")?.value) || 6;

  // Images
  const images = [0,1,2,3].map(i => val(`img${i}`)).filter(Boolean);
  const image  = images[0] || "";

  // Specs
  const specs = {};
  document.querySelectorAll(".spec-row").forEach(row => {
    const k = row.querySelector(".spec-key")?.value.trim();
    const v = row.querySelector(".spec-val")?.value.trim();
    if (k && v) specs[k] = v;
  });

  // Variants — supports both Simple and Matrix mode
  const variants = window._mfsCollectVariants
    ? window._mfsCollectVariants(unit, image)
    : [];

  if (!name || !price || !category || !image) {
    toast("⚠️ Name, Price, Category and at least 1 image are required"); return;
  }

  const btn = document.getElementById("add-product-btn");
  btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Saving…';

  const flashEnd = tags.flash ? Date.now() + flashHours * 3600000 : null;

  const data = {
    name, brand, sku, category, unit, shortDesc, description,
    price, comparePrice: comparePrice || null, discount, offerText,
    stock, baseStock: stock, lowStockAlert,
    image, images,
    specs: Object.keys(specs).length ? specs : {},
    variants: variants.length ? variants : [],
    flash: tags.flash, flashEnd,
    featured: tags.featured, newArrival: tags.newArrival,
    bestSeller: tags.bestSeller, active: tags.active,
    rating: 0, reviews: 0, userReviews: [],
    updatedAt: serverTimestamp()
  };

  try {
    if (editingId) {
      await updateDoc(doc(db, "products", editingId), data);
      toast("✅ Product updated!");
    } else {
      const id = `ADM-${Date.now()}`;
      await setDoc(doc(db, "products", id), { ...data, id, createdAt: serverTimestamp() });
      toast("✅ Product added to Firebase!");
    }
    resetProductForm();
    window.scrollTo({ top: 9999, behavior: "smooth" });
  } catch (err) {
    console.error("saveProduct:", err);
    toast("❌ Error saving. Check connection or permissions.");
  } finally {
    btn.disabled = false; btn.innerHTML = '<i class="fa fa-cloud-upload-alt"></i> Save Product to Firebase';
  }
};

// ── EDIT ─────────────────────────────────────────────────────
window.editProduct = function(id) {
  const p = allProducts.find(x => x.id === id);
  if (!p) return;
  editingId = id;
  window.scrollTo({ top: 0, behavior: "smooth" });

  setVal("p-name", p.name || "");
  setVal("p-brand", p.brand || "");
  setVal("p-sku", p.sku || "");
  setVal("p-category", p.category || "");
  setVal("p-unit", p.unit || "per piece");
  setVal("p-short-desc", p.shortDesc || "");
  setVal("p-description", p.description || "");
  document.getElementById("p-price").value = p.price || "";
  document.getElementById("p-compare-price").value = p.comparePrice || "";
  document.getElementById("p-discount").value = p.discount || "";
  setVal("p-offerText", p.offerText || "");
  document.getElementById("p-stock").value = p.stock ?? p.baseStock ?? "";
  document.getElementById("p-low-stock").value = p.lowStockAlert || 5;

  // Images
  const imgs = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
  [0,1,2,3].forEach(i => { const input = document.getElementById(`img${i}`); if(input) { input.value = imgs[i] || ""; previewImg(i); } });

  // Specs
  document.getElementById("specsBuilder").innerHTML = "";
  specCount = 0;
  if (p.specs) Object.entries(p.specs).forEach(([k,v]) => addSpecRow(k,v));

  // Variants — supports simple and matrix mode
  if (window._mfsLoadVariantsForEdit) {
    window._mfsLoadVariantsForEdit(p);
  } else {
    document.getElementById("variantsBuilder").innerHTML = "";
    variantCount = 0;
    if (p.variants?.length) p.variants.forEach(v => addVariantRow(v));
  }

  // Tags
  tags = { active: p.active !== false, featured: !!p.featured, newArrival: !!p.newArrival, bestSeller: !!p.bestSeller, flash: !!p.flash };
  ['active','featured','newArrival','bestSeller','flash'].forEach(t => setToggle(t, tags[t]));

  if (p.flash && p.flashEnd) document.getElementById("p-flash-hours").value = Math.max(1, Math.round((p.flashEnd - Date.now()) / 3600000));
  document.getElementById("flash-opts").style.display = p.flash ? "block" : "none";

  // Update UI
  document.getElementById("add-product-btn").innerHTML = '<i class="fa fa-save"></i> Update Product';
  document.getElementById("pageTitle").textContent = "Editing: " + p.name;
  document.getElementById("saveHint").textContent = "Editing existing product — Save to update in Firebase";
  toast("✏️ Editing: " + p.name);
};

// ── DELETE ────────────────────────────────────────────────────
window.deleteProduct = async function(id) {
  const p = allProducts.find(x => x.id === id);
  if (!p || !confirm(`Delete "${p.name}"?\nThis cannot be undone.`)) return;
  try { await deleteDoc(doc(db, "products", id)); toast("🗑️ Deleted"); }
  catch(e) { toast("Error deleting"); }
};

// ── TOGGLE FLASH / ACTIVE ─────────────────────────────────────
window.toggleFlash = async function(id) {
  const p = allProducts.find(x=>x.id===id);
  if (!p) return;
  const newFlash = !p.flash;
  await updateDoc(doc(db,"products",id), { flash: newFlash, flashEnd: newFlash ? Date.now()+6*3600000 : null, updatedAt: serverTimestamp() });
  toast(newFlash ? "⚡ Flash sale ON" : "Flash removed");
};
window.toggleActive = async function(id) {
  const p = allProducts.find(x=>x.id===id);
  if (!p) return;
  const newActive = p.active === false ? true : false;
  await updateDoc(doc(db,"products",id), { active: newActive, updatedAt: serverTimestamp() });
  toast(newActive ? "✅ Product enabled" : "Product disabled");
};

// ── SPECS BUILDER ─────────────────────────────────────────────
window.addSpecRow = function(key="", value="") {
  specCount++;
  const div = document.createElement("div");
  div.className = "spec-row";
  div.id = `spec-${specCount}`;
  div.innerHTML = `
    <input class="pf-input spec-key" type="text" placeholder="e.g. Weight" value="${esc(key)}">
    <input class="pf-input spec-val" type="text" placeholder="e.g. 50 kg" value="${esc(value)}">
    <button class="spec-del-btn" onclick="this.closest('.spec-row').remove()" title="Remove"><i class="fa fa-times"></i></button>`;
  document.getElementById("specsBuilder").appendChild(div);
};
window.addSpecPreset = function(key, val) { addSpecRow(key, val); document.getElementById(`specsBuilder`).lastChild?.querySelector(".spec-val")?.focus(); };

// ── VARIANTS BUILDER ──────────────────────────────────────────
window.addVariantRow = function(v={}) {
  variantCount++;
  const n = variantCount;
  const card = document.createElement("div");
  card.className = "variant-card";
  card.id = `variant-${n}`;
  card.innerHTML = `
    <div class="variant-card-header">
      <span class="var-num">${n}</span>
      <span>Variant ${n}</span>
      <button onclick="this.closest('.variant-card').remove()" title="Remove variant"><i class="fa fa-times"></i></button>
    </div>
    <div class="variant-card-body">
      <div class="pf-group">
        <label class="pf-label">Variant Name *</label>
        <input class="pf-input v-name" type="text" placeholder="e.g. Simba 50kg" value="${esc(v.name||'')}">
      </div>
      <div class="pf-group">
        <label class="pf-label">SKU</label>
        <input class="pf-input v-sku" type="text" placeholder="e.g. CMT-SIMBA-50" value="${esc(v.sku||'')}" style="font-family:monospace">
      </div>
      <div class="pf-group">
        <label class="pf-label">Price (KES)</label>
        <input class="pf-input v-price" type="number" placeholder="850" value="${v.price||''}">
      </div>
      <div class="pf-group">
        <label class="pf-label">Stock</label>
        <input class="pf-input v-stock" type="number" placeholder="100" value="${v.stock||''}">
      </div>
      <div class="pf-group">
        <label class="pf-label">Unit</label>
        <select class="pf-select v-unit">
          ${["per piece","per bag","per kg","per litre","per roll","per metre","per box","per set","per pair","per sheet","per tin","per packet"].map(u=>`<option value="${u}"${(v.unit||'per piece')===u?" selected":""}>${u}</option>`).join("")}
        </select>
      </div>
      <div class="pf-group span2">
        <label class="pf-label">Variant Image</label>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <input class="pf-input v-image" type="text"
            placeholder="Upload image using the button →"
            value="${esc(v.image||'')}"
            id="v-img-input-${n}"
            style="flex:1;min-width:160px;background:#fafbfc;cursor:default"
            readonly>
          <button type="button"
            onclick="uploadVariantImage(${n})"
            style="display:inline-flex;align-items:center;gap:6px;padding:9px 16px;
              background:linear-gradient(135deg,#ff6600,#e05500);color:#fff;border:none;
              border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;
              white-space:nowrap;font-family:inherit;flex-shrink:0">
            <i class="fa fa-cloud-upload-alt"></i> Upload
          </button>
        </div>
        <div id="v-img-preview-${n}" style="margin-top:8px;display:${v.image?'block':'none'}">
          <img src="${esc(v.image||'')}"
            style="height:72px;width:72px;object-fit:cover;border-radius:8px;
              border:1.5px solid #e9eaef;background:#f5f5f5"
            onerror="this.style.display='none'">
          <button type="button" onclick="clearVariantImage(${n})"
            style="display:block;margin-top:4px;font-size:11px;color:#ef4444;
              background:none;border:none;cursor:pointer;padding:0;font-weight:600">
            <i class="fa fa-times"></i> Remove image
          </button>
        </div>
      </div>
    </div>`;
  document.getElementById("variantsBuilder").appendChild(card);
};

// ── VARIANT IMAGE UPLOAD (Cloudinary) ────────────────────────
let _cldVariantWidget = null;
let _cldVariantN = 0;

window.uploadVariantImage = function(n) {
  if (!cloudName) {
    toast("⚠️ Set up Cloudinary first — enter your Cloud Name above.");
    document.getElementById("cloudinary-setup-banner")?.scrollIntoView({ behavior:"smooth" });
    return;
  }
  if (typeof cloudinary === "undefined") {
    toast("⚠️ Cloudinary widget not loaded. Check internet connection.");
    return;
  }
  if (!_cldVariantWidget) {
    _cldVariantWidget = cloudinary.createUploadWidget({
      cloudName, uploadPreset,
      folder: "mfs_hardware/variants",
      sources: ["local","camera","url"],
      multiple: false, maxFileSize: 4000000,
      cropping: true, croppingAspectRatio: 1, showSkipCropButton: true,
      styles: { palette: { window:"#FFF", sourceBg:"#F5F5F5", windowBorder:"#FF6600",
        tabIcon:"#FF6600", inactiveTabIcon:"#888", menuIcons:"#FF6600",
        link:"#FF6600", action:"#FF6600", inProgress:"#FF6600",
        complete:"#2E7D32", error:"#E53935", textDark:"#111", textLight:"#FFF" } }
    }, function(error, result) {
      if (error) { toast("❌ Cloudinary: " + (error.message || JSON.stringify(error))); return; }
      if (result && result.event === "success") {
        const url = result.info.secure_url;
        const vn  = _cldVariantN;
        const input = document.getElementById(`v-img-input-${vn}`);
        if (input) { input.value = url; input.readOnly = false; }
        const card = document.getElementById(`variant-${vn}`);
        if (card) { const vImg = card.querySelector(".v-image"); if (vImg) vImg.value = url; }
        const preview = document.getElementById(`v-img-preview-${vn}`);
        if (preview) {
          preview.style.display = "block";
          const img = preview.querySelector("img");
          if (img) { img.src = url; img.style.display = "block"; }
        }
        toast("✅ Variant image uploaded!");
        _cldVariantWidget.close();
      }
    });
  }
  _cldVariantN = n;
  _cldVariantWidget.open();
};

window.clearVariantImage = function(n) {
  const input = document.getElementById(`v-img-input-${n}`);
  if (input) input.value = "";
  const card = document.getElementById(`variant-${n}`);
  if (card) {
    const vImg = card.querySelector(".v-image");
    if (vImg) vImg.value = "";
  }
  const preview = document.getElementById(`v-img-preview-${n}`);
  if (preview) preview.style.display = "none";
};

// ── TOGGLES ───────────────────────────────────────────────────
window.toggleTag = function(key) {
  tags[key] = !tags[key];
  setToggle(key, tags[key]);
  if (key === "flash") document.getElementById("flash-opts").style.display = tags.flash ? "block" : "none";
};
function setToggle(key, val) {
  tags[key] = val;
  const el = document.getElementById(`tog-${key}`);
  if (el) el.classList.toggle("on", val);
}

// ── IMAGE PREVIEW ─────────────────────────────────────────────
window.previewImg = function(i) {
  const url = document.getElementById(`img${i}`)?.value.trim();
  const slot = document.getElementById(`imgSlot${i}`);
  if (!slot) return;
  if (url) {
    slot.classList.add("has-img");
    slot.querySelector(".img-slot-placeholder") && (slot.querySelector(".img-slot-placeholder").style.display="none");
    let img = slot.querySelector("img");
    if (!img) { img=document.createElement("img"); slot.insertBefore(img, slot.querySelector(".img-slot-overlay")); }
    img.src = url;
    img.onerror = () => { slot.classList.remove("has-img"); if(img) img.remove(); slot.querySelector(".img-slot-placeholder") && (slot.querySelector(".img-slot-placeholder").style.display=""); };
  } else {
    slot.classList.remove("has-img");
    const img = slot.querySelector("img"); if(img) img.remove();
    slot.querySelector(".img-slot-placeholder") && (slot.querySelector(".img-slot-placeholder").style.display="");
  }
};
window.clearImg = function(i) { const input=document.getElementById(`img${i}`); if(input){input.value="";previewImg(i);} };

// ── AUTO SKU ──────────────────────────────────────────────────
const SKU_PREFIX = { Tools:"TLS", Paints:"PNT", Tiles:"TIL", Cement:"CMT", Plumbing:"PLB", Electrical:"ELC", Roofing:"RFG", Welding:"WLD", Safety:"SFT", Ceiling:"CLG" };
window.autoSKU = function() {
  const cat = val("p-category");
  const brand = val("p-brand");
  const skuInput = document.getElementById("p-sku");
  if (skuInput && !skuInput.value && cat) {
    const prefix = SKU_PREFIX[cat] || "PRD";
    const brandCode = brand ? brand.substring(0,4).toUpperCase().replace(/\s/g,"") : "";
    skuInput.value = `${prefix}${brandCode ? "-"+brandCode : ""}-${Date.now().toString().slice(-5)}`;
  }
};
function autoGenerateSKU() {
  const cat = val("p-category");
  const name = val("p-name");
  const prefix = SKU_PREFIX[cat] || "PRD";
  const nameCode = name.split(" ").slice(0,2).map(w=>w.substring(0,3).toUpperCase()).join("-");
  return `${prefix}-${nameCode}-${Date.now().toString().slice(-4)}`;
}

// ── DISCOUNT PREVIEW ──────────────────────────────────────────
window.updateDiscPreview = function() {
  const disc = document.getElementById("p-discount")?.value;
  const offer = document.getElementById("p-offerText")?.value.trim();
  const badge = document.getElementById("badge-preview");
  if (!badge) return;
  if (disc || offer) { badge.textContent = offer || `-${disc}% OFF`; badge.style.display = "inline-block"; }
  else badge.style.display = "none";
};

// ── RESET ─────────────────────────────────────────────────────
window.resetProductForm = function() {
  editingId = null;
  ["p-name","p-brand","p-sku","p-short-desc","p-description","p-offerText"].forEach(id => setVal(id,""));
  ["p-price","p-compare-price","p-discount","p-stock","p-low-stock","p-flash-hours"].forEach(id => { const el=document.getElementById(id); if(el)el.value=""; });
  setVal("p-category",""); setVal("p-unit","per piece");
  [0,1,2,3].forEach(i => { setVal(`img${i}`,""); previewImg(i); });
  document.getElementById("specsBuilder").innerHTML = ""; specCount = 0;
  document.getElementById("variantsBuilder").innerHTML = ""; variantCount = 0;
  if (window._mfsResetMatrix) window._mfsResetMatrix();
  tags = { active:true, featured:false, newArrival:false, bestSeller:false, flash:false };
  ['active','featured','newArrival','bestSeller','flash'].forEach(t => setToggle(t, tags[t]));
  document.getElementById("flash-opts").style.display = "none";
  document.getElementById("add-product-btn").innerHTML = '<i class="fa fa-cloud-upload-alt"></i> Save Product to Firebase';
  document.getElementById("pageTitle").textContent = "Add New Product";
  document.getElementById("saveHint").textContent = "Fill in all required fields (*) then save";
  if(document.getElementById("badge-preview")) document.getElementById("badge-preview").style.display = "none";
  window.scrollTo({ top:0, behavior:"smooth" });
};

// ── HELPERS ───────────────────────────────────────────────────
function val(id) { return document.getElementById(id)?.value.trim() || ""; }
function setVal(id, v) { const el=document.getElementById(id); if(el) el.value=v; }
function esc(s) { return String(s||"").replace(/"/g,"&quot;").replace(/</g,"&lt;"); }
function toast(msg) {
  let t = document.getElementById("adminToast");
  if (!t) { t=document.createElement("div"); t.id="adminToast"; t.style.cssText="position:fixed;bottom:24px;right:24px;background:#ff6600;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 16px rgba(0,0,0,.2);transition:opacity .3s"; document.body.appendChild(t); }
  t.textContent=msg; t.style.opacity="1";
  clearTimeout(t._timer); t._timer=setTimeout(()=>t.style.opacity="0",3500);
}

/* ================================================================
   MATRIX VARIANT SYSTEM  — v1.0
   Handles simple + matrix (multi-attribute) variants
   Works alongside existing addVariantRow / clearVariantImage etc.
   ================================================================ */

/* ── STATE ──────────────────────────────────────────────────── */
let variantMode    = 'simple';   // 'simple' | 'matrix'
let attrCount      = 0;          // running ID for attribute rows
let matrixRows     = [];         // generated matrix rows (objects)

/* ── PRESET CATALOGUE ───────────────────────────────────────── */
// When admin types a product name, AI (or presets) suggest attributes + values
const VARIANT_PRESETS = {
  // Tanks
  'tank':       { attrs: [ { name:'Brand',    values:'Kentank,Poa Tank,Roto Tank,Aqualine' },
                            { name:'Capacity', values:'500L,1000L,2500L,3000L,5000L,10000L' } ] },
  // Paint
  'paint':      { attrs: [ { name:'Brand',    values:'Duracoat,Covermatt,Basco,Sadolin' },
                            { name:'Size',     values:'500ml,1L,2.5L,4L,10L,20L' },
                            { name:'Finish',   values:'Matt,Gloss,Satin,Silk' } ] },
  // Cement
  'cement':     { attrs: [ { name:'Brand',    values:'Simba,Bamburi,East African,Rhino' },
                            { name:'Grade',    values:'32.5N,42.5N' } ] },
  // Roofing sheets
  'sheet':      { attrs: [ { name:'Gauge',    values:'Gauge 28,Gauge 30,Gauge 32' },
                            { name:'Length',   values:'2ft,3ft,4ft,6ft,8ft,10ft,12ft' },
                            { name:'Colour',   values:'Tile Red,Charcoal,Evergreen,Blue' } ] },
  'roofing':    { attrs: [ { name:'Gauge',    values:'Gauge 28,Gauge 30,Gauge 32' },
                            { name:'Length',   values:'2ft,3ft,4ft,6ft,8ft,10ft,12ft' } ] },
  // Pipes
  'pipe':       { attrs: [ { name:'Diameter', values:'½",¾",1",1¼",1½",2",3",4"' },
                            { name:'Material', values:'uPVC,HDPE,PPR,Galvanised' } ] },
  // Tiles
  'tile':       { attrs: [ { name:'Size',     values:'30x30cm,40x40cm,60x60cm,60x120cm' },
                            { name:'Finish',   values:'Matt,Polished,Rustic,Glazed' } ] },
  // Wire / Cable
  'wire':       { attrs: [ { name:'Size',     values:'1mm²,1.5mm²,2.5mm²,4mm²,6mm²,10mm²' },
                            { name:'Type',     values:'Single Core,Twin & Earth,Flex' } ] },
  'cable':      { attrs: [ { name:'Size',     values:'1mm²,1.5mm²,2.5mm²,4mm²,6mm²,10mm²' },
                            { name:'Type',     values:'Single Core,Twin & Earth,Flex' } ] },
  // Nails
  'nail':       { attrs: [ { name:'Size',     values:'1",1½",2",2½",3",4",5"' },
                            { name:'Type',     values:'Common,Roofing,Twisted,Oval' } ] },
  // Safety gear
  'glove':      { attrs: [ { name:'Size',     values:'S,M,L,XL,XXL' },
                            { name:'Type',     values:'Cotton,Rubber,Leather,Cut-Resistant' } ] },
  'boot':       { attrs: [ { name:'Size',     values:'38,39,40,41,42,43,44,45,46' },
                            { name:'Type',     values:'Safety Toe,Gumboot,Ankle Boot' } ] },
  // Welding rods
  'electrode':  { attrs: [ { name:'Diameter', values:'2.5mm,3.15mm,4mm,5mm' },
                            { name:'Grade',    values:'E6013,E7018,E7016,E6011' } ] },
  // General fallback
  'default':    { attrs: [ { name:'Variant',  values:'' } ] }
};

function getPreset(productName) {
  if (!productName) return VARIANT_PRESETS.default;
  const lower = productName.toLowerCase();
  for (const key of Object.keys(VARIANT_PRESETS)) {
    if (key !== 'default' && lower.includes(key)) return VARIANT_PRESETS[key];
  }
  return null; // no match — let AI handle it
}

/* ── MODE SWITCHER ──────────────────────────────────────────── */
window.setVariantMode = function(mode) {
  variantMode = mode;
  const isMatrix = mode === 'matrix';

  document.getElementById('simpleVariantPanel').style.display  = isMatrix ? 'none' : 'block';
  document.getElementById('matrixVariantPanel').style.display  = isMatrix ? 'block' : 'none';

  const simBtn = document.getElementById('modeSimpleBtn');
  const matBtn = document.getElementById('modeMatrixBtn');
  const onStyle  = 'border:2px solid #ff6600;background:#ff6600;color:#fff';
  const offStyle = 'border:2px solid #e9eaef;background:#fff;color:#5c6070';
  simBtn.style.cssText += ';' + (isMatrix ? offStyle : onStyle);
  matBtn.style.cssText += ';' + (isMatrix ? onStyle  : offStyle);

  document.getElementById('variantModeLabel').textContent =
    isMatrix ? 'Matrix mode — multi-attribute' : 'Simple mode';

  // Auto-seed attribute rows if matrix and none exist yet
  if (isMatrix && document.getElementById('attributeBuilder').children.length === 0) {
    const name = (document.getElementById('p-name')?.value || '').trim();
    const preset = getPreset(name);
    if (preset) {
      preset.attrs.forEach(a => addAttributeRow(a.name, a.values));
    } else {
      addAttributeRow('Brand', '');
      addAttributeRow('Size', '');
    }
  }
};

/* ── ATTRIBUTE ROW ──────────────────────────────────────────── */
window.addAttributeRow = function(name='', values='') {
  attrCount++;
  const id = attrCount;
  const builder = document.getElementById('attributeBuilder');
  const row = document.createElement('div');
  row.id = `attr-${id}`;
  row.style.cssText = 'display:grid;grid-template-columns:160px 1fr auto;gap:10px;align-items:start';
  row.innerHTML = `
    <div>
      <input id="attr-name-${id}" class="pf-input" type="text"
        placeholder="e.g. Brand, Capacity"
        value="${esc(name)}"
        style="font-weight:700"
        oninput="updateAttrLabel(${id})">
      <span style="font-size:11px;color:#9ba3b4;margin-top:3px;display:block">Attribute name</span>
    </div>
    <div>
      <input id="attr-vals-${id}" class="pf-input" type="text"
        placeholder="Comma-separated values — e.g. Kentank, Poa Tank, Roto Tank"
        value="${esc(values)}">
      <span style="font-size:11px;color:#9ba3b4;margin-top:3px;display:block">Values (comma-separated)</span>
    </div>
    <button type="button" onclick="document.getElementById('attr-${id}').remove()"
      style="padding:9px 11px;background:#fff5f5;border:1.5px solid #fecaca;border-radius:6px;
        color:#ef4444;cursor:pointer;font-size:13px;margin-top:1px">
      <i class="fa fa-times"></i>
    </button>`;
  builder.appendChild(row);
};

window.updateAttrLabel = function(id) { /* future: live label update */ };

/* ── READ ATTRIBUTES ────────────────────────────────────────── */
function readAttributes() {
  const attrs = [];
  document.querySelectorAll('#attributeBuilder > div').forEach(row => {
    const id    = row.id.replace('attr-','');
    const name  = (document.getElementById(`attr-name-${id}`)?.value || '').trim();
    const raw   = (document.getElementById(`attr-vals-${id}`)?.value || '');
    const vals  = raw.split(',').map(v => v.trim()).filter(Boolean);
    if (name && vals.length) attrs.push({ name, vals });
  });
  return attrs;
}

/* ── GENERATE MATRIX ────────────────────────────────────────── */
window.generateMatrix = function() {
  const attrs = readAttributes();
  if (!attrs.length) {
    toast('⚠️ Add at least one attribute with values first'); return;
  }

  // Validate
  for (const a of attrs) {
    if (!a.name)        { toast('⚠️ Fill in all attribute names'); return; }
    if (!a.vals.length) { toast(`⚠️ Add values for "${a.name}"`); return; }
  }

  // Cartesian product
  const combos = cartesian(attrs.map(a => a.vals));
  matrixRows = combos.map((combo, i) => ({
    combo,                                          // e.g. ['Poa Tank','1000L']
    attrNames: attrs.map(a => a.name),              // e.g. ['Brand','Capacity']
    name: combo.join(' – '),                        // e.g. 'Poa Tank – 1000L'
    sku:  '',
    price: '',
    stock: '',
    unit: 'per piece',
    image: '',
    active: true
  }));

  const count = matrixRows.length;
  document.getElementById('matrixCount').textContent = `${count} combinations`;
  renderMatrixTable(attrs, matrixRows);
  document.getElementById('matrixTableWrap').style.display = 'block';
  toast(`✅ ${count} variant rows generated`);
};

function cartesian(arrays) {
  return arrays.reduce((acc, arr) =>
    acc.flatMap(a => arr.map(b => [...a, b])), [[]]
  );
}

/* ── RENDER MATRIX TABLE ────────────────────────────────────── */
function renderMatrixTable(attrs, rows) {
  const head = document.getElementById('matrixHead');
  const body = document.getElementById('matrixBody');
  const unitOptions = ['per piece','per bag','per kg','per litre','per roll',
    'per metre','per box','per set','per pair','per sheet','per tin','per packet'];

  // Header
  const attrHeaders = attrs.map(a =>
    `<th style="${thStyle}">${esc(a.name)}</th>`).join('');
  head.innerHTML = `<tr>
    <th style="${thStyle}">#</th>
    ${attrHeaders}
    <th style="${thStyle}">Price (KES) *</th>
    <th style="${thStyle}">Stock *</th>
    <th style="${thStyle}">Unit</th>
    <th style="${thStyle}">SKU</th>
    <th style="${thStyle}">Image</th>
    <th style="${thStyle}">Active</th>
  </tr>`;

  // Body
  const baseSku = (document.getElementById('p-sku')?.value || 'VAR').toUpperCase();
  body.innerHTML = rows.map((row, i) => {
    const attrCells = row.combo.map(v =>
      `<td style="${tdStyle}"><strong style="color:#1e2330">${esc(v)}</strong></td>`
    ).join('');
    const unitSel = unitOptions.map(u =>
      `<option value="${u}"${row.unit===u?' selected':''}>${u}</option>`).join('');
    const autoSku = `${baseSku}-${row.combo.map(v=>v.replace(/\s+/g,'').toUpperCase().slice(0,4)).join('-')}`;

    return `<tr id="mrow-${i}" style="border-bottom:1px solid #e9eaef">
      <td style="${tdStyle};color:#9ba3b4;font-size:12px">${i+1}</td>
      ${attrCells}
      <td style="${tdStyle}">
        <input class="pf-input mx-price" type="number" placeholder="0"
          value="${row.price||''}"
          style="width:110px;text-align:right"
          oninput="matrixRows[${i}].price=this.value">
      </td>
      <td style="${tdStyle}">
        <input class="pf-input mx-stock" type="number" placeholder="0"
          value="${row.stock||''}"
          style="width:80px;text-align:right"
          oninput="matrixRows[${i}].stock=this.value">
      </td>
      <td style="${tdStyle}">
        <select class="pf-select mx-unit" style="min-width:110px"
          onchange="matrixRows[${i}].unit=this.value">
          ${unitSel}
        </select>
      </td>
      <td style="${tdStyle}">
        <input class="pf-input mx-sku" type="text"
          placeholder="${esc(autoSku)}"
          value="${esc(row.sku || autoSku)}"
          style="width:150px;font-family:monospace;font-size:11px"
          oninput="matrixRows[${i}].sku=this.value">
      </td>
      <td style="${tdStyle}">
        <div style="display:flex;gap:6px;align-items:center">
          <div id="mx-img-thumb-${i}"
            style="width:36px;height:36px;border-radius:6px;background:#f7f8fc;
              border:1.5px solid #e9eaef;overflow:hidden;flex-shrink:0;
              display:flex;align-items:center;justify-content:center;font-size:14px">
            ${row.image ? `<img src="${esc(row.image)}" style="width:100%;height:100%;object-fit:cover">` : '📷'}
          </div>
          <button type="button" onclick="uploadMatrixImage(${i})"
            style="padding:5px 10px;background:#f7f8fc;border:1.5px solid #e9eaef;
              border-radius:5px;font-size:11px;font-weight:700;cursor:pointer;
              color:#1e2330;white-space:nowrap">
            <i class="fa fa-cloud-upload-alt"></i>
          </button>
        </div>
      </td>
      <td style="${tdStyle};text-align:center">
        <input type="checkbox" ${row.active!==false?'checked':''}
          onchange="matrixRows[${i}].active=this.checked"
          style="width:16px;height:16px;cursor:pointer;accent-color:#ff6600">
      </td>
    </tr>`;
  }).join('');
}

const thStyle = 'padding:10px 12px;text-align:left;font-size:11.5px;font-weight:700;color:#5c6070;white-space:nowrap;background:#f7f8fc;border-bottom:1.5px solid #e9eaef';
const tdStyle = 'padding:8px 10px;vertical-align:middle';

/* ── UPLOAD IMAGE TO MATRIX ROW ─────────────────────────────── */
window.uploadMatrixImage = function(i) {
  if (!cloudName) {
    toast('⚠️ Set up Cloudinary first'); return;
  }
  if (typeof cloudinary === 'undefined') {
    toast('⚠️ Cloudinary not loaded'); return;
  }
  const widget = cloudinary.createUploadWidget({
    cloudName, uploadPreset, folder: 'mfs_hardware/variants',
    sources: ['local','camera','url'], multiple: false,
    maxFileSize: 4000000, cropping: true, croppingAspectRatio: 1,
    showSkipCropButton: true
  }, function(err, result) {
    if (!err && result && result.event === 'success') {
      const url = result.info.secure_url;
      matrixRows[i].image = url;
      // Update thumb in table
      const thumb = document.getElementById(`mx-img-thumb-${i}`);
      if (thumb) thumb.innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover">`;
      toast('✅ Variant image uploaded');
      widget.close();
    }
  });
  widget.open();
};

/* ── BULK SET STOCK ─────────────────────────────────────────── */
window.bulkSetStock = function() {
  const val = prompt('Set stock for ALL variants (enter a number):');
  if (!val || isNaN(Number(val))) return;
  matrixRows.forEach((row, i) => {
    row.stock = val;
    const input = document.querySelector(`#mrow-${i} .mx-stock`);
    if (input) input.value = val;
  });
  toast(`✅ All ${matrixRows.length} rows set to ${val} stock`);
};

/* ── AI SUGGEST ATTRIBUTES ──────────────────────────────────── */
window.aiSuggestAttributes = function() {
  const name     = (document.getElementById('p-name')?.value || '').trim();
  const category = (document.getElementById('p-category')?.value || '').trim();
  const key      = localStorage.getItem('mfsGroqApiKey');

  // Try preset first (instant, no API needed)
  const preset = getPreset(name);
  if (preset) {
    document.getElementById('attributeBuilder').innerHTML = '';
    attrCount = 0;
    preset.attrs.forEach(a => addAttributeRow(a.name, a.values));
    toast(`✅ Preset attributes loaded for "${name}"`);
    return;
  }

  if (!key) { toast('⚠️ Set up your Groq API key in the AI Assistant first'); return; }
  if (!name) { toast('⚠️ Enter the product name first'); return; }

  toast('🤖 AI is suggesting attributes…');

  fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type':'application/json', 'Authorization':'Bearer '+key },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.3, max_tokens: 400,
      messages: [
        { role: 'system', content: 'You are a product data assistant for a Kenya hardware store. Respond ONLY with valid JSON, no markdown.' },
        { role: 'user',   content:
          'For a hardware product called "' + name + '"' + (category ? ' (category: '+category+')' : '') +
          ', what are the variant attributes a hardware store in Kenya would use?\n' +
          'Return JSON array:\n' +
          '[{"name":"Attribute Name","values":"val1,val2,val3"},…]\n' +
          'Max 3 attributes. Values should be real options used in Kenya market. No explanation.'
        }
      ]
    })
  })
  .then(r => r.json())
  .then(data => {
    let text = data.choices?.[0]?.message?.content || '';
    text = text.replace(/```json|```/gi,'').trim();
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('bad response');
    const attrs = JSON.parse(match[0]);
    document.getElementById('attributeBuilder').innerHTML = '';
    attrCount = 0;
    attrs.forEach(a => addAttributeRow(a.name || '', a.values || ''));
    toast(`✅ AI suggested ${attrs.length} attributes`);
  })
  .catch(() => {
    // Fallback to generic
    document.getElementById('attributeBuilder').innerHTML = '';
    attrCount = 0;
    addAttributeRow('Brand', '');
    addAttributeRow('Size / Capacity', '');
    toast('⚠️ Could not get AI suggestions — generic attributes added');
  });
};

/* ── AI SUGGEST MATRIX PRICES ───────────────────────────────── */
window.aiSuggestMatrixPrices = function() {
  const name = (document.getElementById('p-name')?.value || '').trim();
  const key  = localStorage.getItem('mfsGroqApiKey');
  if (!key)             { toast('⚠️ Set up Groq API key in AI Assistant'); return; }
  if (!matrixRows.length) { toast('⚠️ Generate the matrix first'); return; }
  if (!name)              { toast('⚠️ Enter product name first'); return; }

  toast('🤖 AI is researching Kenya prices for all variants…');

  const variantList = matrixRows.map((r,i) => `${i}: ${r.name}`).join('\n');

  fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type':'application/json', 'Authorization':'Bearer '+key },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.3, max_tokens: 800,
      messages: [
        { role:'system', content:'You are a Kenya hardware market pricing expert. Respond ONLY with valid JSON array, no markdown, no explanation.' },
        { role:'user', content:
          'Give realistic Kenya retail prices (KES) for these variants of "' + name + '":\n\n' +
          variantList + '\n\n' +
          'Return a JSON array with one object per variant in the same order:\n' +
          '[{"index":0,"price":1200,"note":"typical mid-range"},…]\n' +
          'Use realistic Kenya 2025 hardware market prices. Price should be the selling price including small margin.'
        }
      ]
    })
  })
  .then(r => r.json())
  .then(data => {
    let text = data.choices?.[0]?.message?.content || '';
    text = text.replace(/```json|```/gi,'').trim();
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('bad response');
    const prices = JSON.parse(match[0]);
    let filled = 0;
    prices.forEach(p => {
      const i = Number(p.index);
      if (i >= 0 && i < matrixRows.length && p.price) {
        matrixRows[i].price = p.price;
        const input = document.querySelector(`#mrow-${i} .mx-price`);
        if (input) {
          input.value = p.price;
          input.style.background = '#fff7f0';
          setTimeout(() => { if(input) input.style.background = ''; }, 1500);
        }
        filled++;
      }
    });
    toast(`✅ AI filled prices for ${filled} variants — review before saving`);
  })
  .catch(e => {
    toast('❌ Could not get prices: ' + e.message);
  });
};

/* ── READ MATRIX INTO variants[] ────────────────────────────── */
function readMatrixVariants(fallbackUnit, fallbackImage) {
  return matrixRows
    .filter(row => row.active !== false)
    .map((row, i) => {
      const priceInput = document.querySelector(`#mrow-${i} .mx-price`);
      const stockInput = document.querySelector(`#mrow-${i} .mx-stock`);
      const skuInput   = document.querySelector(`#mrow-${i} .mx-sku`);
      const unitInput  = document.querySelector(`#mrow-${i} .mx-unit`);

      const price = Number(priceInput?.value) || Number(row.price) || 0;
      const stock = parseInt(stockInput?.value) || parseInt(row.stock) || 0;
      const sku   = (skuInput?.value || row.sku || '').trim();
      const unit  = unitInput?.value || row.unit || fallbackUnit;

      // Build attrs object for each variant: {Brand:'Poa Tank', Capacity:'1000L'}
      const attrs = {};
      row.attrNames.forEach((n, idx) => { attrs[n] = row.combo[idx]; });

      return {
        name:   row.name,
        sku:    sku,
        price,
        stock,
        unit,
        image:  row.image || fallbackImage,
        attrs,       // NEW — structured attributes stored in Firestore
        active: true
      };
    });
}

/* ── PATCH SAVE FUNCTION TO SUPPORT BOTH MODES ──────────────── */
// We monkey-patch the variant reading part so matrix variants
// are serialised exactly like simple variants — fully backwards compatible.
const _origCollectVariants = window._origCollectVariants || null;

function collectVariants(fallbackUnit, fallbackImage) {
  if (variantMode === 'matrix' && matrixRows.length) {
    return readMatrixVariants(fallbackUnit, fallbackImage);
  }
  // Simple mode — existing logic
  const variants = [];
  document.querySelectorAll('.variant-card').forEach((card, i) => {
    const vname  = card.querySelector('.v-name')?.value.trim();
    const vsku   = card.querySelector('.v-sku')?.value.trim();
    const vprice = Number(card.querySelector('.v-price')?.value) || 0;
    const vstock = parseInt(card.querySelector('.v-stock')?.value) || 0;
    const vunit  = card.querySelector('.v-unit')?.value || fallbackUnit;
    const vimage = card.querySelector('.v-image')?.value.trim() || fallbackImage;
    if (vname) variants.push({ name:vname, sku:vsku||`VAR-${i+1}`, price:vprice, stock:vstock, unit:vunit, image:vimage });
  });
  return variants;
}
window._mfsCollectVariants = collectVariants;

/* ── LOAD PRODUCT BACK INTO MATRIX (edit mode) ──────────────── */
// When editing a product that was saved with matrix attrs, restore matrix mode
function loadVariantsForEdit(product) {
  const variants = product.variants || [];
  if (!variants.length) return;

  // Detect if matrix (has attrs field on first variant)
  const isMatrix = variants[0]?.attrs && typeof variants[0].attrs === 'object';

  if (!isMatrix) {
    // Simple mode — existing addVariantRow logic
    setVariantMode('simple');
    document.getElementById('variantsBuilder').innerHTML = '';
    variantCount = 0;
    variants.forEach(v => addVariantRow(v));
    return;
  }

  // Matrix mode — reconstruct attributes and rows
  setVariantMode('matrix');
  document.getElementById('attributeBuilder').innerHTML = '';
  attrCount = 0;

  // Re-derive attribute names and unique values from saved variants
  const attrNames  = Object.keys(variants[0].attrs);
  const attrValues = {};
  attrNames.forEach(n => { attrValues[n] = []; });
  variants.forEach(v => {
    attrNames.forEach(n => {
      if (v.attrs[n] && !attrValues[n].includes(v.attrs[n]))
        attrValues[n].push(v.attrs[n]);
    });
  });
  attrNames.forEach(n => addAttributeRow(n, attrValues[n].join(',')));

  // Generate matrix then fill in saved prices/stock/images
  generateMatrix();
  setTimeout(() => {
    matrixRows.forEach((row, i) => {
      const saved = variants.find(v =>
        attrNames.every(n => v.attrs[n] === row.combo[attrNames.indexOf(n)])
      );
      if (!saved) return;
      row.price  = saved.price  || '';
      row.stock  = saved.stock  || '';
      row.sku    = saved.sku    || '';
      row.image  = saved.image  || '';
      row.active = saved.active !== false;
      const priceEl = document.querySelector(`#mrow-${i} .mx-price`);
      const stockEl = document.querySelector(`#mrow-${i} .mx-stock`);
      const skuEl   = document.querySelector(`#mrow-${i} .mx-sku`);
      if (priceEl) priceEl.value = row.price;
      if (stockEl) stockEl.value = row.stock;
      if (skuEl)   skuEl.value   = row.sku;
      if (row.image) {
        const thumb = document.getElementById(`mx-img-thumb-${i}`);
        if (thumb) thumb.innerHTML = `<img src="${esc(row.image)}" style="width:100%;height:100%;object-fit:cover">`;
      }
    });
  }, 100);
}
window._mfsLoadVariantsForEdit = loadVariantsForEdit;

/* ── RESET MATRIX on form clear ─────────────────────────────── */
function resetMatrixState() {
  variantMode = 'simple';
  attrCount   = 0;
  matrixRows  = [];
  document.getElementById('attributeBuilder').innerHTML   = '';
  document.getElementById('matrixBody').innerHTML          = '';
  document.getElementById('matrixHead').innerHTML          = '';
  document.getElementById('matrixTableWrap').style.display = 'none';
  document.getElementById('matrixCount').textContent       = '';
  setVariantMode('simple');
}
window._mfsResetMatrix = resetMatrixState;

/* ── CSS for matrix table ───────────────────────────────────── */
(function injectMatrixStyle() {
  const s = document.createElement('style');
  s.textContent = `
    #matrixTable input.pf-input { padding:6px 8px; font-size:12.5px; }
    #matrixTable select.pf-select { padding:6px 8px; font-size:12px; }
    #matrixTable tr:hover td { background:#fffbf7; }
    .attr-row-label { font-size:11.5px; color:#9ba3b4; margin-top:3px; display:block; }
    #attributeBuilder .pf-input { font-size:13px; }
    @media(max-width:700px){
      #matrixTableWrap { font-size:11.5px; }
      #matrixTable input.pf-input { width:80px !important; }
    }
  `;
  document.head.appendChild(s);
})();