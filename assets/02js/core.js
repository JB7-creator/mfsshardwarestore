// =============================================
//   MFS HARDWARE — core.js  (SHARED)
//   assets/02js/core.js
//   SELECT ALL → DELETE → PASTE THIS
// =============================================

// ===== GLOBALS (declared ONCE here, never in other files) =====
var allProducts = [];
var wishlist = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];

// ===== CART EXPIRY — auto-clear carts older than 7 days =====
(function checkCartExpiry() {
  var saved = localStorage.getItem('cartSavedAt');
  if (saved) {
    var age = Date.now() - parseInt(saved);
    var sevenDays = 7 * 24 * 60 * 60 * 1000;
    if (age > sevenDays) {
      localStorage.removeItem('mfsCart');
      localStorage.removeItem('cart');
      localStorage.removeItem('cartSavedAt');
      cart = [];
    }
  }
})();

// ===== SANITIZE — prevent XSS from user input / product data =====
function sanitize(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// ===== STAR RENDERER =====
function renderStars(rating) {
  rating = rating || 0;
  var stars = '';
  for (var i = 1; i <= 5; i++) {
    stars += i <= Math.floor(rating) ? '★' : '☆';
  }
  return stars;
}

// ===== TOAST =====
function showToast(message) {
  var existing = document.getElementById('toast');
  var toast = existing || document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  if (!existing) document.body.appendChild(toast);

  // Reset animation
  toast.classList.remove('show');
  void toast.offsetWidth;
  setTimeout(function () { toast.classList.add('show'); }, 20);
  setTimeout(function () { toast.classList.remove('show'); }, 2800);
}

// ===== CART COUNT =====
function updateCartCount() {
  var cartData = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var countEl = document.getElementById('cart-count');
  if (!countEl) return;
  var total = cartData.reduce(function (s, i) { return s + (i.quantity || i.qty || 1); }, 0);
  countEl.textContent = total;
}

// ===== SAVE CART HELPER (always stamp time) =====
function saveCart(cartData) {
  localStorage.setItem('mfsCart', JSON.stringify(cartData));
  localStorage.setItem('cartSavedAt', Date.now());
  updateCartCount();
}

// ===== SEARCH =====
function performSearch() {
  var input = document.getElementById('globalSearch');
  if (!input) return;
  var q = input.value.trim();
  if (!q) return;
  window.location.href = '02products.html?search=' + encodeURIComponent(q);
}

// ===== FILTER DRAWER (products page mobile) =====
function toggleFilterDrawer() {
  var drawer = document.getElementById('filterDrawer');
  var overlay = document.querySelector('.filter-overlay');
  if (!drawer) return;
  drawer.classList.toggle('active');
  if (overlay) overlay.classList.toggle('active');
}

// ===== STICKY CART (homepage / product page) =====
function updateStickyCart() {
  var cartData = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var bar = document.getElementById('sticky-cart');
  var text = document.getElementById('sticky-cart-text');
  if (!bar) return;
  if (cartData.length === 0) { bar.style.display = 'none'; return; }

  var totalQty = 0, totalAmt = 0;
  cartData.forEach(function (item) {
    var q = item.quantity || item.qty || 1;
    totalQty += q;
    var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : item.price;
    totalAmt += price * q;
  });

  if (text) text.textContent = totalQty + ' item(s) — KES ' + totalAmt.toLocaleString();
  bar.style.display = 'flex';
}

function goToCart() { window.location.href = '04cart.html'; }

// ===== FORMAT NAME =====
function formatFullName(name) {
  return String(name || '').toLowerCase().split(' ')
    .filter(function (w) { return w; })
    .map(function (w) { return w[0].toUpperCase() + w.slice(1); })
    .join(' ');
}

// ===== PHONE VALIDATION =====
function isValidKenyanPhone(phone) {
  var clean = String(phone).replace(/\D/g, '');
  return clean.length === 10 && (clean.startsWith('07') || clean.startsWith('01'));
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();
  updateStickyCart();
});