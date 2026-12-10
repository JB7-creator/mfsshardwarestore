// =============================================
//   MFS HARDWARE — account.js
//   assets/02js/account.js   (NEW FILE — CREATE IT)
// =============================================

document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();
  var user = getUser();
  if (user) {
    showDashboard(user);
  } else {
    document.getElementById('authWrap').style.display = 'flex';
    document.getElementById('dashWrap').style.display = 'none';
  }
  // Prefill if URL has ?tab=signup
  if (window.location.search.includes('signup')) switchAuthTab('signup');
});


// ===========================
// USER STORAGE
// ===========================
function getUser() {
  var u = localStorage.getItem('mfsUser');
  return u ? JSON.parse(u) : null;
}

function saveUser(user) {
  localStorage.setItem('mfsUser', JSON.stringify(user));
}


// ===========================
// SIGN IN
// ===========================
function signIn() {
  var phone = document.getElementById('si-phone').value.trim();
  var pin = document.getElementById('si-pin').value.trim();
  clearAuthErrors();

  var valid = true;
  if (!isValidKenyanPhone(phone)) { setAuthErr('si-phone-err', 'Enter a valid phone (07XXXXXXXX)'); valid = false; }
  if (!pin || pin.length !== 4 || isNaN(pin)) { setAuthErr('si-pin-err', 'PIN must be 4 digits'); valid = false; }
  if (!valid) return;

  var accounts = JSON.parse(localStorage.getItem('mfsAccounts')) || [];
  var user = accounts.find(function (a) { return a.phone === phone && a.pin === pin; });

  if (!user) {
    setAuthErr('si-pin-err', 'Incorrect phone or PIN');
    return;
  }

  saveUser(user);
  showToast('Welcome back, ' + user.name.split(' ')[0] + '! 👋');
  setTimeout(function () { showDashboard(user); }, 600);
}


// ===========================
// SIGN UP
// ===========================
function signUp() {
  var name = document.getElementById('su-name').value.trim();
  var phone = document.getElementById('su-phone').value.trim();
  var location = document.getElementById('su-location').value.trim();
  var pin = document.getElementById('su-pin').value.trim();
  clearAuthErrors();

  var valid = true;
  if (!name || name.length < 3) { setAuthErr('su-name-err', 'Enter your full name'); valid = false; }
  if (!isValidKenyanPhone(phone)) { setAuthErr('su-phone-err', 'Enter a valid phone (07XXXXXXXX)'); valid = false; }
  if (!pin || pin.length !== 4 || isNaN(pin)) { setAuthErr('su-pin-err', 'PIN must be exactly 4 digits'); valid = false; }
  if (!valid) return;

  var accounts = JSON.parse(localStorage.getItem('mfsAccounts')) || [];
  if (accounts.find(function (a) { return a.phone === phone; })) {
    setAuthErr('su-phone-err', 'An account with this number already exists');
    return;
  }

  var newUser = {
    id: 'USR-' + Date.now(),
    name: formatFullName(name),
    phone: phone,
    location: location || 'Muriru, Narumoru',
    pin: pin,
    createdAt: new Date().toLocaleDateString('en-GB')
  };

  accounts.push(newUser);
  localStorage.setItem('mfsAccounts', JSON.stringify(accounts));
  saveUser(newUser);

  showToast('Account created! Welcome, ' + newUser.name.split(' ')[0] + '! 🎉');
  setTimeout(function () { showDashboard(newUser); }, 600);
}


// ===========================
// SIGN OUT
// ===========================
function signOut() {
  if (!confirm('Sign out of your account?')) return;
  localStorage.removeItem('mfsUser');
  document.getElementById('dashWrap').style.display = 'none';
  document.getElementById('authWrap').style.display = 'flex';
  showToast('Signed out successfully');
}


// ===========================
// SHOW DASHBOARD
// ===========================
function showDashboard(user) {
  document.getElementById('authWrap').style.display = 'none';
  document.getElementById('dashWrap').style.display = 'block';

  // Fill profile sidebar
  var initials = user.name.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
  document.getElementById('accAvatar').textContent = initials;
  document.getElementById('accName').textContent = user.name;
  document.getElementById('accPhone').textContent = user.phone;
  document.getElementById('accLocation').textContent = user.location || 'Muriru, Narumoru';

  // Wishlist badge
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var wlBadge = document.getElementById('wishlistNavBadge');
  if (wlBadge) wlBadge.textContent = wl.length;

  // Fill edit form
  document.getElementById('edit-name').value = user.name;
  document.getElementById('edit-phone').value = user.phone;
  document.getElementById('edit-location').value = user.location || '';

  loadOrders(user, 'all');
}


// ===========================
// LOAD ORDERS
// ===========================
function loadOrders(user, filter) {
  var allOrders = JSON.parse(localStorage.getItem('orders')) || [];
  // Match by phone number
  var myOrders = allOrders.filter(function (o) {
    return o.phone === user.phone ||
      o.phone.replace(/\D/g, '') === user.phone.replace(/\D/g, '');
  }).reverse();

  var badge = document.getElementById('ordersNavBadge');
  if (badge) badge.textContent = myOrders.length;

  var filtered = filter === 'all' ? myOrders : myOrders.filter(function (o) { return o.status === filter; });
  var list = document.getElementById('ordersList');
  if (!list) return;

  if (filtered.length === 0) {
    list.innerHTML =
      '<div class="acc-empty-orders">' +
      '<i class="fa fa-shopping-bag"></i>' +
      '<h3>' + (filter === 'all' ? "You haven't placed any orders yet" : 'No ' + filter + ' orders') + '</h3>' +
      '<a href="02products.html" class="acc-shop-btn"><i class="fa fa-store"></i> Start Shopping</a>' +
      '</div>';
    return;
  }

  list.innerHTML = filtered.map(function (o) {
    var statusClass = { Pending: 'badge-pending', Processing: 'badge-processing', Delivered: 'badge-delivered', Cancelled: 'badge-cancelled' }[o.status] || 'badge-pending';
    var itemCount = (o.items || []).reduce(function (s, i) { return s + i.quantity; }, 0);
    var itemThumb = (o.items || []).slice(0, 3).map(function (item) {
      return '<img loading="lazy" src="' + sanitize(item.image || '') + '" onerror="this.src=\'assets/03images/placeholder.svg\'" title="' + sanitize(item.name) + '">';
    }).join('');

    return '<div class="acc-order-card">' +
      '<div class="acc-order-top">' +
      '<div class="acc-order-id-wrap">' +
      '<span class="acc-order-id">' + sanitize(o.id) + '</span>' +
      '<span class="acc-order-date"><i class="fa fa-calendar"></i> ' + sanitize(o.date) + '</span>' +
      '</div>' +
      '<span class="acc-status-badge ' + statusClass + '">' + sanitize(o.status) + '</span>' +
      '</div>' +
      '<div class="acc-order-body">' +
      '<div class="acc-order-thumbs">' + itemThumb + '</div>' +
      '<div class="acc-order-info">' +
      '<span>' + itemCount + ' item' + (itemCount !== 1 ? 's' : '') + '</span>' +
      '<span class="acc-order-delivery"><i class="fa fa-truck"></i> ' + sanitize(o.delivery || 'Store Pickup') + '</span>' +
      '</div>' +
      '<div class="acc-order-total">KES ' + Number(o.total).toLocaleString() + '</div>' +
      '</div>' +
      '<div class="acc-order-actions">' +
      '<a href="10track-order.html?id=' + o.id + '" class="acc-order-btn primary"><i class="fa fa-search-location"></i> Track Order</a>' +
      '<a href="https://wa.me/254716356483?text=' + encodeURIComponent('Hi, I need help with order ' + o.id) + '" class="acc-order-btn wa" target="_blank"><i class="fab fa-whatsapp"></i> Get Help</a>' +
      '</div></div>';
  }).join('');
}

function filterOrders(filter, btn) {
  document.querySelectorAll('.order-tab').forEach(function (t) { t.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  var user = getUser();
  if (user) loadOrders(user, filter);
}


// ===========================
// SAVE PROFILE
// ===========================
function saveProfile() {
  var user = getUser();
  if (!user) return;

  var newName = document.getElementById('edit-name').value.trim();
  var newLocation = document.getElementById('edit-location').value.trim();
  var newPin = document.getElementById('edit-pin').value.trim();

  if (!newName || newName.length < 3) { showToast('⚠️ Enter a valid name'); return; }
  if (newPin && (newPin.length !== 4 || isNaN(newPin))) { showToast('⚠️ PIN must be 4 digits'); return; }

  user.name = formatFullName(newName);
  user.location = newLocation || user.location;
  if (newPin) user.pin = newPin;

  // Update in accounts array
  var accounts = JSON.parse(localStorage.getItem('mfsAccounts')) || [];
  accounts = accounts.map(function (a) { return a.phone === user.phone ? user : a; });
  localStorage.setItem('mfsAccounts', JSON.stringify(accounts));
  saveUser(user);

  // Refresh sidebar
  document.getElementById('accName').textContent = user.name;
  document.getElementById('accLocation').textContent = user.location;
  document.getElementById('edit-pin').value = '';

  showToast('✅ Profile updated successfully');
}


// ===========================
// SECTION SWITCHING
// ===========================
function showSection(name, link) {
  document.querySelectorAll('.acc-section').forEach(function (s) { s.style.display = 'none'; });
  document.querySelectorAll('.acc-nav-link').forEach(function (l) { l.classList.remove('active'); });
  var section = document.getElementById('section-' + name);
  if (section) section.style.display = 'block';
  if (link) link.classList.add('active');
  return false;
}


// ===========================
// AUTH UI HELPERS
// ===========================
function switchAuthTab(tab) {
  document.getElementById('form-signin').style.display = tab === 'signin' ? 'block' : 'none';
  document.getElementById('form-signup').style.display = tab === 'signup' ? 'block' : 'none';
  document.getElementById('tab-signin').classList.toggle('active', tab === 'signin');
  document.getElementById('tab-signup').classList.toggle('active', tab === 'signup');
  clearAuthErrors();
}

function togglePin(inputId, iconId) {
  var input = document.getElementById(inputId);
  var icon = document.getElementById(iconId);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  if (icon) icon.className = input.type === 'password' ? 'fa fa-eye' : 'fa fa-eye-slash';
}

function setAuthErr(id, msg) {
  var el = document.getElementById(id); if (el) el.textContent = msg;
}
function clearAuthErrors() {
  ['si-phone-err','si-pin-err','su-name-err','su-phone-err','su-pin-err'].forEach(function (id) {
    var el = document.getElementById(id); if (el) el.textContent = '';
  });
}