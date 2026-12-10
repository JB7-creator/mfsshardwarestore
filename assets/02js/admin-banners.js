/* ============================================================
   MFS HARDWARE — admin-banners.js
   Manages hero slider, side banners, brand logos
   Saves to Firestore settings/banners document
   Loads with type="module"
   ============================================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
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

// ── CLOUDINARY ────────────────────────────────────────────────
const cloudName    = () => localStorage.getItem("mfsCloudName") || "";
const uploadPreset = () => localStorage.getItem("mfsUploadPreset") || "mfs_hardware";

function uploadImage(onSuccess, aspectHint) {
  const cn = cloudName();
  if (!cn) { toast("⚠️ Set your Cloudinary Cloud Name in the Products admin first"); return; }
  if (typeof cloudinary === "undefined") { toast("⚠️ Cloudinary widget not loaded"); return; }

  const ratioMap = { "3:1": 3, "3:2": 1.5, "5:2": 2.5 };
  const ratio = ratioMap[aspectHint] || null;

  const widget = cloudinary.createUploadWidget({
    cloudName: cn,
    uploadPreset: uploadPreset(),
    folder: "mfs_hardware/banners",
    sources: ["local", "camera", "url"],
    multiple: false,
    maxFileSize: 8000000,
    cropping: true,
    croppingAspectRatio: ratio,
    showSkipCropButton: true,
    styles: {
      palette: { window:"#FFFFFF", sourceBg:"#F5F5F5", windowBorder:"#FF6600",
                 tabIcon:"#FF6600", inactiveTabIcon:"#888", menuIcons:"#FF6600",
                 link:"#FF6600", action:"#FF6600", inProgress:"#FF6600",
                 complete:"#2E7D32", error:"#E53935", textDark:"#111", textLight:"#FFF" }
    }
  }, (error, result) => {
    if (!error && result && result.event === "success") {
      onSuccess(result.info.secure_url);
      widget.close();
    }
  });
  widget.open();
}

// ── DEFAULT BANNER DATA ───────────────────────────────────────
const DEFAULTS = {
  slides: [
    { active: true,  tag: "Hot Deals",    heading: "Duracoat Paints — Best Prices in Muriru", subtext: "Premium quality paints for every surface",          cta: "Shop Now",    link: "02products.html?brand=Duracoat", image: "assets/03images/Duracoatoffers.jpg" },
    { active: true,  tag: "Save Big",     heading: "Up to 20% Off Duracoat Products",          subtext: "Limited time offer — grab yours today",            cta: "View Offers", link: "02products.html?brand=Duracoat", image: "assets/03images/Duracoatdiscounts.jpg" },
    { active: true,  tag: "New Arrivals", heading: "Bosch Power Tools — Built to Last",        subtext: "Professional grade tools for every builder",       cta: "Shop Bosch",  link: "02products.html?brand=Bosch",    image: "assets/03images/Boschoffers.jpg" }
  ],
  sideBanner: { active: true, label: "🔧 Power Tools", link: "02products.html?category=Tools", image: "assets/03images/drill.jpg" },
  brands: [
    { name: "Bosch",     link: "02products.html?brand=Bosch",     image: "assets/03images/boschbrand.jpg" },
    { name: "Duracoat",  link: "02products.html?brand=Duracoat",  image: "assets/03images/duracoatbrand.jpg" },
    { name: "Covermatt", link: "02products.html?brand=Covermatt", image: "assets/03images/covermattbrand.jpg" },
    { name: "Maisha",    link: "02products.html?brand=Maisha",    image: "assets/03images/maishabrand.jpg" },
    { name: "Dumuzas",   link: "02products.html?brand=Dumuzas",   image: "assets/03images/dumuzasbrand.jpg" }
  ]
};

// Current working state
let DATA = JSON.parse(JSON.stringify(DEFAULTS));

// ── AUTH GUARD ────────────────────────────────────────────────
onAuthStateChanged(auth, user => {
  if (!user) { window.location.href = "07admin-login.html"; return; }
  loadBanners();
});

// ── LOAD FROM FIRESTORE ───────────────────────────────────────
async function loadBanners() {
  try {
    const snap = await getDoc(doc(db, "settings", "banners"));
    if (snap.exists()) {
      const saved = snap.data().value || snap.data(); // support both formats
      if (saved.slides)     DATA.slides     = saved.slides;
      if (saved.sideBanner) DATA.sideBanner = saved.sideBanner;
      if (saved.brands)     DATA.brands     = saved.brands;
      const ts = snap.data().updatedAt;
      setStatus("saved", "✅ Loaded from Firebase — last saved: " + (ts?.toDate?.()?.toLocaleString() || "unknown"));
    } else {
      setStatus("", "ℹ️ No banners saved yet — using defaults. Click Save to publish.");
    }
  } catch(e) {
    setStatus("", "⚠️ Could not load from Firebase — editing defaults");
  }
  renderAll();
}

// ── RENDER ALL ────────────────────────────────────────────────
function renderAll() {
  renderSlides();
  renderSideBanner();
  renderBrands();
}

// ── RENDER HERO SLIDES ────────────────────────────────────────
function renderSlides() {
  const container = document.getElementById("sliderSlots");
  if (!container) return;
  container.innerHTML = DATA.slides.map((s, i) => `
    <div class="slider-slot" id="slide-slot-${i}">
      <div class="slot-hdr">
        <span class="slot-title"><span class="slot-num">${i+1}</span> Slide ${i+1}${i===0?' <span style="font-size:11px;color:var(--brand);font-weight:600">(First shown)</span>':''}</span>
        <div class="toggle-wrap">
          <span class="toggle-label">Active</span>
          <label class="toggle"><input type="checkbox" id="slide-active-${i}" ${s.active?'checked':''} onchange="updateSlide(${i},'active',this.checked)"><span class="toggle-slider"></span></label>
        </div>
      </div>
      <div class="slot-body">
        <div class="img-upload-block">
          <div class="img-preview" id="slide-preview-${i}" onclick="uploadSlideImg(${i})">
            ${s.image ? `<img src="${s.image}" onerror="this.style.display='none'">` : ''}
            <i class="fa fa-cloud-upload-alt" style="font-size:22px"></i>
            <span style="font-size:11px">Click to upload (1200×400)</span>
          </div>
          <button class="upload-btn" onclick="uploadSlideImg(${i})"><i class="fa fa-cloud-upload-alt"></i> Upload via Cloudinary</button>
          <input class="field-group" style="width:100%;padding:7px 10px;border:1px solid var(--border);border-radius:6px;font-size:11px;font-family:var(--font)" id="slide-img-${i}" type="text" placeholder="or paste URL here" value="${s.image||''}" oninput="updateSlide(${i},'image',this.value);refreshPreview(${i})">
        </div>
        <div class="slot-fields">
          <div class="field-row">
            <div class="field-group">
              <label>Tag / Badge</label>
              <input type="text" id="slide-tag-${i}" value="${esc(s.tag||'')}" placeholder="e.g. Hot Deals" oninput="updateSlide(${i},'tag',this.value)">
            </div>
            <div class="field-group">
              <label>CTA Button Text</label>
              <input type="text" id="slide-cta-${i}" value="${esc(s.cta||'')}" placeholder="e.g. Shop Now" oninput="updateSlide(${i},'cta',this.value)">
            </div>
          </div>
          <div class="field-group">
            <label>Heading (main big text)</label>
            <input type="text" id="slide-heading-${i}" value="${esc(s.heading||'')}" placeholder="e.g. Bosch Power Tools — Built to Last" oninput="updateSlide(${i},'heading',this.value)">
          </div>
          <div class="field-group">
            <label>Subtext (small line below heading)</label>
            <input type="text" id="slide-subtext-${i}" value="${esc(s.subtext||'')}" placeholder="e.g. Professional tools for every builder" oninput="updateSlide(${i},'subtext',this.value)">
          </div>
          <div class="field-group">
            <label>CTA Link (where button goes)</label>
            <input type="text" id="slide-link-${i}" value="${esc(s.link||'')}" placeholder="e.g. 02products.html?category=Tools" oninput="updateSlide(${i},'link',this.value)">
          </div>
        </div>
      </div>
    </div>
  `).join('');
}

function uploadSlideImg(i) {
  uploadImage(url => {
    DATA.slides[i].image = url;
    document.getElementById(`slide-img-${i}`).value = url;
    refreshPreview(i);
    toast(`✅ Slide ${i+1} image uploaded!`);
  }, "3:1");
}

function refreshPreview(i) {
  const url = document.getElementById(`slide-img-${i}`)?.value.trim();
  const prev = document.getElementById(`slide-preview-${i}`);
  if (!prev) return;
  let img = prev.querySelector('img');
  if (url) {
    if (!img) { img = document.createElement('img'); prev.insertBefore(img, prev.firstChild); }
    img.src = url;
    img.style.display = '';
  } else if (img) {
    img.style.display = 'none';
  }
}

window.updateSlide = function(i, field, val) { DATA.slides[i][field] = val; };
window.uploadSlideImg = uploadSlideImg;
window.refreshPreview = refreshPreview;

// ── RENDER SIDE BANNER ────────────────────────────────────────
function renderSideBanner() {
  const el = document.getElementById("sideBannerSlots");
  if (!el) return;
  const s = DATA.sideBanner;
  el.innerHTML = `
    <div class="slider-slot">
      <div class="slot-hdr">
        <span class="slot-title"><span class="slot-num">2</span> Side Banner (Tools / Promo)</span>
        <div class="toggle-wrap">
          <span class="toggle-label">Active</span>
          <label class="toggle"><input type="checkbox" id="side-active" ${s.active?'checked':''} onchange="DATA.sideBanner.active=this.checked"><span class="toggle-slider"></span></label>
        </div>
      </div>
      <div class="slot-body">
        <div class="img-upload-block">
          <div class="img-preview side-ratio" onclick="uploadSideImg()">
            ${s.image ? `<img src="${s.image}" onerror="this.style.display='none'">` : ''}
            <i class="fa fa-cloud-upload-alt" style="font-size:22px"></i>
            <span style="font-size:11px">235 × 155 px</span>
          </div>
          <button class="upload-btn" onclick="uploadSideImg()"><i class="fa fa-cloud-upload-alt"></i> Upload via Cloudinary</button>
          <input style="width:100%;padding:7px 10px;border:1px solid var(--border);border-radius:6px;font-size:11px;font-family:var(--font)" id="side-img" type="text" value="${s.image||''}" placeholder="or paste URL" oninput="DATA.sideBanner.image=this.value;refreshSidePreview()">
        </div>
        <div class="slot-fields">
          <div class="field-group">
            <label>Label (shown over image)</label>
            <input type="text" id="side-label" value="${esc(s.label||'')}" placeholder="e.g. 🔧 Power Tools" oninput="DATA.sideBanner.label=this.value">
          </div>
          <div class="field-group">
            <label>Link (where it goes on click)</label>
            <input type="text" id="side-link" value="${esc(s.link||'')}" placeholder="e.g. 02products.html?category=Tools" oninput="DATA.sideBanner.link=this.value">
          </div>
        </div>
      </div>
    </div>`;
}

function uploadSideImg() {
  uploadImage(url => {
    DATA.sideBanner.image = url;
    document.getElementById("side-img").value = url;
    refreshSidePreview();
    toast("✅ Side banner image uploaded!");
  }, "3:2");
}
function refreshSidePreview() {
  const url = document.getElementById("side-img")?.value.trim();
  const prev = document.querySelector(".side-ratio");
  if (!prev) return;
  let img = prev.querySelector("img");
  if (url) { if(!img){img=document.createElement("img");prev.insertBefore(img,prev.firstChild);}img.src=url;img.style.display=''; }
  else if(img) img.style.display='none';
}
window.uploadSideImg = uploadSideImg;
window.refreshSidePreview = refreshSidePreview;

// ── RENDER BRAND LOGOS ────────────────────────────────────────
function renderBrands() {
  const el = document.getElementById("brandSlots");
  if (!el) return;
  el.innerHTML = DATA.brands.map((b, i) => `
    <div class="brand-slot">
      <div style="font-size:11px;font-weight:800;color:var(--brand);text-transform:uppercase;letter-spacing:.5px">Brand ${i+1}</div>
      <div class="img-preview brand-ratio" onclick="uploadBrandImg(${i})">
        ${b.image ? `<img src="${b.image}" style="object-fit:contain;padding:8px" onerror="this.style.display='none'">` : ''}
        <i class="fa fa-image" style="font-size:18px;color:#ccc"></i>
        <span style="font-size:10px;color:#bbb">200×80 PNG</span>
      </div>
      <button class="upload-btn" onclick="uploadBrandImg(${i})"><i class="fa fa-cloud-upload-alt"></i> Upload Logo</button>
      <div class="field-group">
        <label>Brand Name</label>
        <input type="text" id="brand-name-${i}" value="${esc(b.name||'')}" placeholder="e.g. Bosch" oninput="DATA.brands[${i}].name=this.value">
      </div>
      <div class="field-group">
        <label>Link</label>
        <input type="text" id="brand-link-${i}" value="${esc(b.link||'')}" placeholder="02products.html?brand=Bosch" oninput="DATA.brands[${i}].link=this.value">
      </div>
    </div>
  `).join('');
}

function uploadBrandImg(i) {
  uploadImage(url => {
    DATA.brands[i].image = url;
    renderBrands();
    toast(`✅ Brand ${i+1} logo uploaded!`);
  }, "5:2");
}
window.uploadBrandImg = uploadBrandImg;

// ── SAVE ALL TO FIRESTORE ─────────────────────────────────────
window.saveAll = async function() {
  const btn = document.getElementById("saveAllBtn");
  btn.disabled = true;
  btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Saving…';
  setStatus("saving", "Saving to Firebase…");
  try {
    // Must wrap in {value:...} so MFS.settings.get('banners') returns it correctly
    await setDoc(doc(db, "settings", "banners"), {
      value: {
        slides:     DATA.slides,
        sideBanner: DATA.sideBanner,
        brands:     DATA.brands,
      },
      updatedAt: serverTimestamp()
    });
    setStatus("saved", "✅ All banners saved to Firebase — live on store now!");
    toast("🎉 Banners saved and live!");
  } catch(e) {
    setStatus("", "❌ Save failed: " + e.message);
    toast("❌ Save failed — " + e.message);
  }
  btn.disabled = false;
  btn.innerHTML = '<i class="fa fa-cloud-upload-alt"></i> Save All to Firebase';
};

// ── HELPERS ───────────────────────────────────────────────────
function setStatus(type, msg) {
  const dot = document.getElementById("statusDot");
  const txt = document.getElementById("statusMsg");
  if (dot) dot.className = "status-dot " + type;
  if (txt) txt.textContent = msg;
}

function esc(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function toast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg; t.style.opacity = "1";
  clearTimeout(t._t); t._t = setTimeout(() => t.style.opacity = "0", 3000);
}