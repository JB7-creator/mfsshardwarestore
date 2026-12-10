// =============================================
//   MFS HARDWARE — track-order.js
//   assets/02js/track-order.js   (NEW FILE — CREATE IT)
// =============================================

document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();

  // Auto-search if URL has ?id=MFS-XXXXXX
  var urlId = new URLSearchParams(window.location.search).get('id');
  if (urlId) {
    document.getElementById('trackInput').value = urlId;
    searchOrder();
  }

  // Show recent orders if logged in
  var user = getUser();
  if (user) loadMyOrders(user);
});


// ===========================
// SEARCH ORDER
// ===========================
function searchOrder() {
  var input = document.getElementById('trackInput').value.trim();
  if (!input) { showToast('⚠️ Enter an Order ID or phone number'); return; }

  var orders = JSON.parse(localStorage.getItem('orders')) || [];
  var found = null;

  // Match by Order ID (case-insensitive)
  found = orders.find(function (o) {
    return o.id.toLowerCase() === input.toLowerCase();
  });

  // Match by phone if not found by ID
  if (!found) {
    var cleanInput = input.replace(/\D/g, '');
    found = orders.find(function (o) {
      var cleanPhone = (o.phone || '').replace(/\D/g, '');
      return cleanPhone === cleanInput || cleanPhone.endsWith(cleanInput);
    });
  }

  var resultArea = document.getElementById('trackResult');
  var foundEl = document.getElementById('trackFound');
  var notFoundEl = document.getElementById('trackNotFound');

  resultArea.style.display = 'block';
  resultArea.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (found) {
    foundEl.style.display = 'block';
    notFoundEl.style.display = 'none';
    renderOrderResult(found);
  } else {
    foundEl.style.display = 'none';
    notFoundEl.style.display = 'block';
    var nfq = document.getElementById('trackNotFoundQuery');
    if (nfq) nfq.textContent = '"' + input + '"';
  }
}


// ===========================
// RENDER ORDER RESULT
// ===========================
function renderOrderResult(o) {
  var set = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };

  set('trackOrderId', o.id);
  set('trackOrderDate', o.date || '—');
  set('tName', o.name || '—');
  set('tPhone', o.phone || '—');
  set('tLocation', o.location || '—');
  set('tDelivery', o.delivery || 'Store Pickup');
  set('tPayment', o.payment || '—');
  set('tSubtotal', 'KES ' + Number(o.subtotal || 0).toLocaleString());
  set('tDelivFee', o.deliveryFee > 0 ? 'KES ' + Number(o.deliveryFee).toLocaleString() : 'FREE');
  set('tTotal', 'KES ' + Number(o.total).toLocaleString());

  // Notes
  var notesRow = document.getElementById('tNotesRow');
  if (notesRow) { notesRow.style.display = o.notes ? 'flex' : 'none'; set('tNotes', o.notes || ''); }

  // Status pill
  var pill = document.getElementById('trackStatusPill');
  if (pill) {
    pill.textContent = o.status || 'Pending';
    pill.className = 'track-status-pill pill-' + (o.status || 'Pending').toLowerCase();
  }

  // Progress steps
  updateProgressSteps(o.status);

  // Items
  var itemsList = document.getElementById('trackItemsList');
  if (itemsList) {
    itemsList.innerHTML = (o.items || []).map(function (item) {
      var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
      return '<div class="track-item-row">' +
        '<img class="track-item-img" src="' + sanitize(item.image || '') + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
        '<div class="track-item-info">' +
        '<span class="track-item-name">' + sanitize(item.name) + '</span>' +
        '<span class="track-item-qty">Qty: ' + item.quantity + '</span>' +
        '</div>' +
        '<span class="track-item-price">KES ' + (price * item.quantity).toLocaleString() + '</span>' +
        '</div>';
    }).join('');
  }

  // WhatsApp help button
  var waBtn = document.getElementById('trackWaBtn');
  if (waBtn) {
    var msg = 'Hi, I need help with order *' + o.id + '*. Current status: ' + o.status;
    waBtn.href = 'https://wa.me/254716356483?text=' + encodeURIComponent(msg);
  }
}


// ===========================
// PROGRESS STEPS
// ===========================
function updateProgressSteps(status) {
  var steps = ['tStep1', 'tStep2', 'tStep3', 'tStep4'];
  var cancelBar = document.getElementById('trackCancelledBar');

  // Status levels
  var level = { Pending: 1, Processing: 2, Shipped: 3, Delivered: 4, Cancelled: 0 }[status] || 1;

  if (status === 'Cancelled') {
    steps.forEach(function (s) {
      var el = document.getElementById(s);
      if (el) { el.className = 'track-step cancelled'; }
    });
    if (cancelBar) cancelBar.style.display = 'flex';
    return;
  }

  if (cancelBar) cancelBar.style.display = 'none';

  steps.forEach(function (s, i) {
    var el = document.getElementById(s);
    if (!el) return;
    if (i + 1 < level) el.className = 'track-step done';
    else if (i + 1 === level) el.className = 'track-step active';
    else el.className = 'track-step';
  });
}


// ===========================
// MY RECENT ORDERS (logged-in user)
// ===========================
function loadMyOrders(user) {
  var allOrders = JSON.parse(localStorage.getItem('orders')) || [];
  var myOrders = allOrders.filter(function (o) {
    return o.phone === user.phone ||
      (o.phone || '').replace(/\D/g, '') === user.phone.replace(/\D/g, '');
  }).reverse().slice(0, 5);

  var wrap = document.getElementById('trackMyOrders');
  var list = document.getElementById('trackMyOrdersList');
  if (!wrap || !list || myOrders.length === 0) return;

  wrap.style.display = 'block';

  list.innerHTML = myOrders.map(function (o) {
    var statusClass = { Pending: 'pill-pending', Processing: 'pill-processing', Delivered: 'pill-delivered', Cancelled: 'pill-cancelled' }[o.status] || 'pill-pending';
    var itemCount = (o.items || []).reduce(function (s, i) { return s + i.quantity; }, 0);

    return '<div class="track-recent-card" onclick="trackThisOrder(\'' + o.id + '\')">' +
      '<div class="track-recent-top">' +
      '<span class="track-recent-id">' + sanitize(o.id) + '</span>' +
      '<span class="track-recent-date">' + sanitize(o.date || '') + '</span>' +
      '<span class="track-status-pill ' + statusClass + '">' + sanitize(o.status) + '</span>' +
      '</div>' +
      '<div class="track-recent-body">' +
      '<span class="track-recent-items">' + itemCount + ' item' + (itemCount !== 1 ? 's' : '') + '</span>' +
      '<span class="track-recent-total">KES ' + Number(o.total).toLocaleString() + '</span>' +
      '<span class="track-recent-cta">Track <i class="fa fa-chevron-right"></i></span>' +
      '</div></div>';
  }).join('');
}

function trackThisOrder(id) {
  document.getElementById('trackInput').value = id;
  searchOrder();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}


// ===========================
// HELPER: get logged-in user
// ===========================
function getUser() {
  var u = localStorage.getItem('mfsUser');
  return u ? JSON.parse(u) : null;
}