/* ============================================================
   MFS HARDWARE — Separate CRM Portal (assets/02js/crm.js)
   ============================================================ */

let allClients = [];

function showCrmToast(msg) {
  const t = document.getElementById("adminToast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2800);
}

function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function initCrm() {
  if (!window.MFS) return setTimeout(initCrm, 150);

  const user = await window.MFS.auth.guard("07admin-login.html");
  if (user && user.email) {
    const el = document.getElementById("adminEmailDisplay");
    if (el) el.textContent = user.email;
  }

  await loadClients();
  renderQrCodes();
}

async function loadClients() {
  allClients = await window.MFS.customers.getAll();
  updateKpis();
  renderClientsTable();
  updateCampaignReach();
}

function updateKpis() {
  const total = allClients.length;
  const contractors = allClients.filter(c => c.segment === "contractor").length;
  const emailSubs = allClients.filter(c => c.email && c.optInEmail !== false).length;
  const spend = allClients.reduce((s, c) => s + (Number(c.totalSpend) || 0), 0);

  document.getElementById("kpiTotalClients").textContent = total.toLocaleString();
  document.getElementById("kpiContractors").textContent = contractors.toLocaleString();
  document.getElementById("kpiEmailSubs").textContent = emailSubs.toLocaleString();
  document.getElementById("kpiTotalSpend").textContent = spend.toLocaleString();
}

function getFilteredClients() {
  const q = (document.getElementById("crmSearch").value || "").trim().toLowerCase();
  const seg = document.getElementById("crmSegFilter").value;
  const opt = document.getElementById("crmOptFilter").value;

  return allClients.filter(c => {
    if (seg && c.segment !== seg) return false;
    if (opt === "email" && (!c.email || c.optInEmail === false)) return false;
    if (opt === "wa" && c.optInWhatsApp === false) return false;
    if (q) {
      const hay = `${c.name || ""} ${c.phone || ""} ${c.email || ""} ${c.location || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderClientsTable() {
  const body = document.getElementById("crmClientsBody");
  const list = getFilteredClients();

  if (!list.length) {
    body.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-3)">No clients match. Click "Sync Orders" or share your /join QR code.</td></tr>';
    return;
  }

  body.innerHTML = list.map(c => {
    const seg = c.segment || "diy";
    const segLabel = seg === "contractor" ? "Contractor" : seg === "reseller" ? "Reseller" : "DIY";
    const waPhone = "254" + String(c.phone || "").replace(/^0/, "");
    return `<tr>
      <td><strong>${esc(c.name || "MFS Client")}</strong><div style="font-size:11px;color:var(--text-3)">${esc(c.location || "—")}</div></td>
      <td>${esc(c.phone)}</td>
      <td>${esc(c.email || "—")}</td>
      <td><span class="seg-badge seg-${esc(seg)}">${segLabel}</span></td>
      <td>${Number(c.totalOrders) || 0} orders<div style="font-size:11px;color:var(--text-3)">KES ${(Number(c.totalSpend) || 0).toLocaleString()}</div></td>
      <td style="font-size:12px;color:var(--text-2)">${esc(c.source || "manual")}</td>
      <td>
        <a href="https://wa.me/${waPhone}" target="_blank" class="btn btn-outline" style="padding:5px 9px;font-size:11px" title="Message on WhatsApp"><i class="fab fa-whatsapp"></i></a>
      </td>
    </tr>`;
  }).join("");
}

window.renderClientsTable = renderClientsTable;

window.switchCrmTab = function (tab, btn) {
  document.querySelectorAll(".crm-tab").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".crm-panel").forEach(p => p.classList.remove("active"));
  if (btn) btn.classList.add("active");
  const panel = document.getElementById("panel-" + tab);
  if (panel) panel.classList.add("active");
};

window.syncOrdersToCrm = async function () {
  const btn = document.getElementById("syncOrdersBtn");
  btn.disabled = true;
  btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Syncing...';
  try {
    const res = await window.MFS.customers.syncFromOrders();
    await loadClients();
    showCrmToast(`Synced ${res.synced} client(s) from orders`);
  } catch (e) {
    showCrmToast("Sync failed: " + e.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa fa-sync"></i> Sync Orders';
  }
};

window.openAddClientModal = function () {
  document.getElementById("addClientModal").classList.add("open");
};
window.closeAddClientModal = function () {
  document.getElementById("addClientModal").classList.remove("open");
};

window.saveManualClient = async function () {
  const name = document.getElementById("mc-name").value.trim();
  const phone = window.MFS.customers.normalizePhone(document.getElementById("mc-phone").value.trim());
  const email = document.getElementById("mc-email").value.trim();
  const location = document.getElementById("mc-location").value.trim();
  const segment = document.getElementById("mc-segment").value;

  if (!name || phone.length !== 10 || (!phone.startsWith("07") && !phone.startsWith("01"))) {
    showCrmToast("Enter a valid name and Kenyan number (07... or 01...)");
    return;
  }

  await window.MFS.customers.subscribe({ name, phone, email, location, segment, source: "crm_manual" });
  closeAddClientModal();
  document.getElementById("mc-name").value = "";
  document.getElementById("mc-phone").value = "";
  document.getElementById("mc-email").value = "";
  document.getElementById("mc-location").value = "";
  await loadClients();
  showCrmToast("Client saved to CRM");
};

function getCampaignTargetList() {
  const seg = document.getElementById("campAudience").value;
  return allClients.filter(c => seg === "all" || c.segment === seg);
}

window.updateCampaignReach = function () {
  const list = getCampaignTargetList();
  const emails = list.filter(c => c.email && c.optInEmail !== false).length;
  const wa = list.filter(c => c.optInWhatsApp !== false).length;
  document.getElementById("campReachCount").textContent = `${list.length} client(s)`;
  document.getElementById("campReachBreakdown").textContent = `${emails} with Email · ${wa} with WhatsApp`;
};

window.insertLatestProducts = async function () {
  const products = (window.allProducts && window.allProducts.length)
    ? window.allProducts
    : await window.MFS.products.getAll();
  const latest = products.filter(p => p.active !== false).slice(0, 5);
  if (!latest.length) {
    showCrmToast("No active products found");
    return;
  }
  const lines = latest.map(p => `- ${p.name}: KES ${Number(p.price || 0).toLocaleString()}`).join("\n");
  const body = document.getElementById("campBody");
  body.value = (body.value ? body.value + "\n\n" : "") + "New Arrivals at MFS Hardware (Muriru, Narumoru):\n" + lines + "\n\nOrder via WhatsApp: +254 716 356 483";
  showCrmToast("Inserted latest 5 products");
};

window.launchEmailCampaign = function () {
  const list = getCampaignTargetList().filter(c => c.email && c.optInEmail !== false);
  if (!list.length) {
    showCrmToast("No clients with email in this segment");
    return;
  }
  const bcc = list.map(c => c.email).join(",");
  const subject = encodeURIComponent(document.getElementById("campSubject").value.trim());
  const body = encodeURIComponent(document.getElementById("campBody").value.trim());
  window.location.href = `mailto:?bcc=${encodeURIComponent(bcc)}&subject=${subject}&body=${body}`;
};

window.copyWhatsAppBroadcast = async function () {
  const list = getCampaignTargetList().filter(c => c.optInWhatsApp !== false);
  const phones = list.map(c => c.phone).join(", ");
  const text = document.getElementById("campBody").value.trim();
  const payload = `NUMBERS (${list.length}):\n${phones}\n\nMESSAGE:\n${text}`;
  await navigator.clipboard.writeText(payload);
  showCrmToast(`Copied ${list.length} WhatsApp numbers + message`);
};

window.exportClientsCsv = function (campaignOnly = false) {
  const list = campaignOnly ? getCampaignTargetList() : getFilteredClients();
  const rows = [["Name", "Phone", "Email", "Location", "Segment", "TotalOrders", "TotalSpend"]];
  list.forEach(c => {
    rows.push([
      `"${(c.name || "").replace(/"/g, '""')}"`,
      c.phone || "",
      c.email || "",
      `"${(c.location || "").replace(/"/g, '""')}"`,
      c.segment || "diy",
      c.totalOrders || 0,
      c.totalSpend || 0
    ]);
  });
  const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mfs-crm-clients.csv";
  a.click();
};

function renderQrCodes() {
  if (typeof QRCode === "undefined") return;
  const joinUrl = window.location.origin + "/subscribe.html";
  const waUrl = "https://wa.me/254716356483?text=JOIN%20MFS";
  document.getElementById("qrWebUrlText").textContent = joinUrl;

  const webBox = document.getElementById("qrWebJoin");
  const waBox = document.getElementById("qrWaJoin");
  webBox.innerHTML = "";
  waBox.innerHTML = "";
  new QRCode(webBox, { text: joinUrl, width: 170, height: 170 });
  new QRCode(waBox, { text: waUrl, width: 170, height: 170 });
}

window.copySubscribeLink = async function () {
  const joinUrl = window.location.origin + "/subscribe.html";
  await navigator.clipboard.writeText(joinUrl);
  showCrmToast("Copied subscribe link: " + joinUrl);
};

window.crmLogout = function () {
  window.MFS.auth.logout();
};

document.addEventListener("DOMContentLoaded", initCrm);
