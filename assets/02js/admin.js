/* ============================================================
   MFS HARDWARE — admin.js  (Firebase version)
   Dashboard: orders, stats, revenue chart, customers
   ============================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, doc, updateDoc, query, orderBy, onSnapshot, serverTimestamp, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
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

// ── AUTH GUARD ───────────────────────────────────────────────
onAuthStateChanged(auth, user => {
  if (!user) { localStorage.removeItem("adminLoggedIn"); window.location.href = "07admin-login.html"; }
  else {
    localStorage.setItem("adminLoggedIn", "true");
    const el = document.getElementById("adminEmailDisplay");
    if (el) el.textContent = user.email;
    initDashboard();
  }
});

window.adminLogout = async function() {
  if (confirm("Sign out of admin panel?")) {
    await signOut(auth);
    localStorage.removeItem("adminLoggedIn");
    window.location.href = "07admin-login.html";
  }
};

// ── STATE ────────────────────────────────────────────────────
let currentPage = 1;
const ordersPerPage = 10;
let allOrders = [];

function initDashboard() {
  onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc")), snap => {
    allOrders = [];
    snap.forEach(d => allOrders.push({ id: d.id, ...d.data() }));
    loadDashboard(); loadAdminOrders(); loadAnalytics(); loadRevenueChart(); loadCustomers(); checkNewOrders();
  }, err => {
    console.error("Orders listener:", err);
    allOrders = JSON.parse(localStorage.getItem("orders") || "[]");
    loadDashboard(); loadAdminOrders();
  });

  document.getElementById("search-orders")?.addEventListener("input",  () => { currentPage = 1; loadAdminOrders(); });
  document.getElementById("status-filter")?.addEventListener("change", () => { currentPage = 1; loadAdminOrders(); });
  document.getElementById("dateFilter")?.addEventListener("change",    () => { currentPage = 1; loadAdminOrders(); });
  document.getElementById("clear-orders-btn")?.addEventListener("click", clearOrders);
}

// ── DASHBOARD STATS ──────────────────────────────────────────
function loadDashboard() {
  const today = new Date().toISOString().slice(0, 10);
  let revenueTotal = 0, revenueToday = 0, pending = 0;
  allOrders.forEach(o => {
    const t = Number(o.total) || 0;
    revenueTotal += t;
    if (o.date && o.date.slice(0, 10) === today) revenueToday += t;
    if (["Pending", "Processing"].includes(o.status)) pending++;
  });
  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s("total-orders",   allOrders.length);
  s("total-revenue",  "KES " + revenueTotal.toLocaleString());
  s("today-revenue",  "KES " + revenueToday.toLocaleString());
  s("pending-orders", pending);
}

// ── ORDERS TABLE ─────────────────────────────────────────────
function loadAdminOrders() {
  const table = document.getElementById("admin-orders");
  if (!table) return;
  const searchVal = document.getElementById("search-orders")?.value.toLowerCase() || "";
  const statusVal = document.getElementById("status-filter")?.value || "All";
  const dateVal   = document.getElementById("dateFilter")?.value || "all";
  const now = new Date();

  const filtered = allOrders.filter(o => {
    const d = new Date(o.date || 0);
    if (searchVal) {
      const n = (o.customer || o.name || "").toLowerCase();
      if (!n.includes(searchVal) && !(o.phone || "").includes(searchVal)) return false;
    }
    if (statusVal !== "All" && o.status !== statusVal) return false;
    if (dateVal === "today" && d.toDateString() !== now.toDateString()) return false;
    if (dateVal === "7days")  { const x = new Date(); x.setDate(now.getDate()-7);  if (d < x) return false; }
    if (dateVal === "30days") { const x = new Date(); x.setDate(now.getDate()-30); if (d < x) return false; }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ordersPerPage));
  if (currentPage > totalPages) currentPage = 1;
  const paged = filtered.slice((currentPage - 1) * ordersPerPage, currentPage * ordersPerPage);

  const colours = { Pending:"#ff9800", Processing:"#2196f3", Completed:"#4caf50", Delivered:"#4caf50", Cancelled:"#f44336" };

  table.innerHTML = paged.length ? paged.map(o => {
    const c = colours[o.status] || "#888";
    const date = o.date ? new Date(o.date).toLocaleDateString("en-KE") : "—";
    return `<tr>
      <td><strong>${o.id}</strong><br><small style="color:#888">${date}</small></td>
      <td>${o.customer || o.name || "—"}</td>
      <td>${o.phone || "—"}</td>
      <td>${o.deliveryType || "—"} (KES ${o.deliveryFee || 0})</td>
      <td><strong>KES ${Number(o.total || 0).toLocaleString()}</strong></td>
      <td>
        <select onchange="updateOrderStatus('${o.id}', this.value)"
          style="border:1.5px solid ${c};border-radius:6px;padding:4px 8px;font-size:12px;font-weight:600;color:${c}">
          ${["Pending","Processing","Completed","Delivered","Cancelled"].map(s =>
            `<option value="${s}"${o.status===s?" selected":""}>${s}</option>`).join("")}
        </select>
      </td>
      <td>
        <button onclick="viewOrder('${o.id}')"
          style="background:#ff6600;color:#fff;border:none;border-radius:6px;padding:5px 12px;cursor:pointer;font-size:12px">
          View
        </button>
      </td>
    </tr>`;
  }).join("") : "<tr><td colspan='7' style='text-align:center;padding:20px;color:#aaa'>No matching orders</td></tr>";

  const pg = document.getElementById("pagination");
  if (pg) {
    pg.innerHTML = "";
    for (let i = 1; i <= totalPages; i++) {
      const btn = document.createElement("button");
      btn.textContent = i;
      if (i === currentPage) { btn.style.background = "#ff6600"; btn.style.color = "#fff"; }
      btn.addEventListener("click", () => { currentPage = i; loadAdminOrders(); });
      pg.appendChild(btn);
    }
  }
}

// ── VIEW ORDER ───────────────────────────────────────────────
window.viewOrder = function(orderId) {
  const o = allOrders.find(x => x.id === orderId);
  if (!o) return;
  const items = (o.items || []).map(i =>
    `<tr><td>${i.name}${i.variantName?` <small style="color:#888">(${i.variantName})</small>`:""}</td>
     <td style="text-align:center">${i.quantity}</td>
     <td style="text-align:right">KES ${Number(i.price*i.quantity).toLocaleString()}</td></tr>`).join("");
  document.getElementById("modalBody").innerHTML = `
    <div style="font-size:14px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">
        <div><span style="color:#888;font-size:11px">ORDER ID</span><br><strong>${o.id}</strong></div>
        <div><span style="color:#888;font-size:11px">DATE</span><br><strong>${o.date?new Date(o.date).toLocaleDateString("en-KE"):"—"}</strong></div>
        <div><span style="color:#888;font-size:11px">CUSTOMER</span><br><strong>${o.customer||o.name||"—"}</strong></div>
        <div><span style="color:#888;font-size:11px">PHONE</span><br><strong>${o.phone||"—"}</strong></div>
        <div><span style="color:#888;font-size:11px">LOCATION</span><br><strong>${o.location||"—"}</strong></div>
        <div><span style="color:#888;font-size:11px">PAYMENT</span><br><strong>${o.payment||"—"}</strong></div>
      </div>
      ${o.notes?`<div style="background:#fff8f0;border-radius:8px;padding:10px;margin-bottom:12px;font-size:12px"><strong>Notes:</strong> ${o.notes}</div>`:""}
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px">
        <thead><tr style="background:#f5f5f5"><th style="padding:8px;text-align:left">Item</th><th style="padding:8px;text-align:center">Qty</th><th style="padding:8px;text-align:right">Subtotal</th></tr></thead>
        <tbody>${items}</tbody>
      </table>
      <div style="display:flex;justify-content:space-between;padding:10px;background:#fff8f0;border-radius:8px;font-weight:600;margin-bottom:6px">
        <span>Delivery Fee</span><span>KES ${Number(o.deliveryFee||0).toLocaleString()}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding:12px;background:#ff6600;border-radius:8px;color:#fff;font-weight:800;font-size:16px">
        <span>TOTAL</span><span>KES ${Number(o.total||0).toLocaleString()}</span>
      </div>
      <div style="margin-top:14px">
        <label style="font-size:12px;font-weight:600;color:#555">Update Status:</label>
        <select onchange="updateOrderStatus('${o.id}', this.value)"
          style="margin-left:8px;padding:6px 10px;border-radius:6px;border:1.5px solid #ff6600;font-weight:600;color:#ff6600">
          ${["Pending","Processing","Completed","Delivered","Cancelled"].map(s =>
            `<option value="${s}"${o.status===s?" selected":""}>${s}</option>`).join("")}
        </select>
      </div>
    </div>`;
  document.getElementById("orderModal").style.display = "block";
};

window.closeModal = function() {
  document.getElementById("orderModal").style.display = "none";
};

// ── UPDATE STATUS ────────────────────────────────────────────
window.updateOrderStatus = async function(orderId, newStatus) {
  try {
    await updateDoc(doc(db, "orders", orderId), { status: newStatus, updatedAt: serverTimestamp() });
    const local = JSON.parse(localStorage.getItem("orders") || "[]");
    localStorage.setItem("orders", JSON.stringify(local.map(o => o.id === orderId ? {...o, status: newStatus} : o)));
  } catch (err) {
    console.error("updateOrderStatus:", err);
    showAdminToast("Could not update — check connection");
  }
};

// ── ANALYTICS ────────────────────────────────────────────────
function loadAnalytics() {
  const stats = {};
  allOrders.forEach(o => (o.items||[]).forEach(i => {
    if (!stats[i.id]) stats[i.id] = { name: i.name, quantity: 0, revenue: 0 };
    stats[i.id].quantity += i.quantity;
    stats[i.id].revenue  += i.quantity * i.price;
  }));
  const list = document.getElementById("top-products");
  if (!list) return;
  const sorted = Object.values(stats).sort((a,b) => b.quantity - a.quantity).slice(0,5);
  list.innerHTML = sorted.length
    ? sorted.map(p => `<li>${p.name} — ${p.quantity} sold (KES ${p.revenue.toLocaleString()})</li>`).join("")
    : "<li>No sales yet</li>";
}

// ── REVENUE CHART ────────────────────────────────────────────
function loadRevenueChart() {
  const days = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    days[d.toISOString().slice(0,10)] = 0;
  }
  allOrders.forEach(o => { if (o.date && days.hasOwnProperty(o.date.slice(0,10))) days[o.date.slice(0,10)] += Number(o.total)||0; });
  const ctx = document.getElementById("revenueChart");
  if (!ctx) return;
  if (window.revenueChartInstance) window.revenueChartInstance.destroy();
  window.revenueChartInstance = new Chart(ctx, {
    type: "bar",
    data: { labels: Object.keys(days), datasets: [{ label: "Revenue (KES)", data: Object.values(days), backgroundColor: "#ff6600", borderRadius: 6 }] },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

// ── CUSTOMERS ────────────────────────────────────────────────
function loadCustomers() {
  const stats = {};
  allOrders.forEach(o => {
    if (!o.phone) return;
    if (!stats[o.phone]) stats[o.phone] = { name: o.customer||o.name||"—", phone: o.phone, totalOrders: 0, totalSpent: 0 };
    stats[o.phone].totalOrders++;
    stats[o.phone].totalSpent += Number(o.total)||0;
  });
  const table = document.getElementById("customer-table");
  if (!table) return;
  const sorted = Object.values(stats).sort((a,b) => b.totalSpent - a.totalSpent);
  table.innerHTML = sorted.length
    ? sorted.map(c => `<tr><td>${c.name}</td><td>${c.phone}</td><td>${c.totalOrders}</td><td>KES ${c.totalSpent.toLocaleString()}</td></tr>`).join("")
    : "<tr><td colspan='4' style='text-align:center;color:#aaa'>No customers yet</td></tr>";
}

// ── NEW ORDER ALERT ──────────────────────────────────────────
function checkNewOrders() {
  const lastSeen = Number(localStorage.getItem("lastSeenOrders")) || 0;
  if (allOrders.length > lastSeen && lastSeen > 0) showAdminToast(`📦 ${allOrders.length - lastSeen} new order(s) received!`);
  localStorage.setItem("lastSeenOrders", allOrders.length);
}

// ── EXPORT CSV ───────────────────────────────────────────────
window.exportOrders = function() {
  let csv = "Order ID,Customer,Phone,Total,Status,Date\n";
  allOrders.forEach(o => { csv += `${o.id},"${o.customer||o.name||""}",${o.phone||""},${o.total},${o.status},${o.date||""}\n`; });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type:"text/csv" }));
  a.download = `mfs-orders-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
};

// ── CLEAR ORDERS ─────────────────────────────────────────────
async function clearOrders() {
  if (!confirm("Delete ALL orders from Firebase? This cannot be undone.")) return;
  let count = 0;
  for (const o of allOrders) {
    try { await deleteDoc(doc(db, "orders", o.id)); count++; } catch(e) { console.error(e); }
  }
  localStorage.removeItem("orders");
  localStorage.setItem("lastSeenOrders", 0);
  showAdminToast(`Deleted ${count} orders`);
}

// ── TOAST ────────────────────────────────────────────────────
function showAdminToast(msg) {
  let t = document.getElementById("adminToast");
  if (!t) {
    t = document.createElement("div"); t.id = "adminToast";
    t.style.cssText = "position:fixed;bottom:24px;right:24px;background:#ff6600;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 16px rgba(0,0,0,.2);transition:opacity .3s";
    document.body.appendChild(t);
  }
  t.textContent = msg; t.style.opacity = "1";
  clearTimeout(t._timer); t._timer = setTimeout(() => t.style.opacity = "0", 3000);
}