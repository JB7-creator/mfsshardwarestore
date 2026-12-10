// =============================================
//   MFS HARDWARE — cart.js
//   assets/02js/cart.js
//   SELECT ALL → DELETE → PASTE THIS
// =============================================

document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();
  renderCart();
});

// ===== RENDER CART =====
function renderCart() {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var list = document.getElementById('cartItemsList');
  var countEl = document.getElementById('cartItemCount');
  if (!list) return;

  cart = validateCartStock(cart);
  var totalItems = cart.reduce(function (s, i) { return s + (i.quantity || i.qty || 1); }, 0);
  if (countEl) countEl.textContent = totalItems;

  if (cart.length === 0) {
    list.innerHTML =
      '<div class="cart-empty">' +
      '<i class="fa fa-shopping-cart"></i>' +
      '<h3>Your cart is empty</h3>' +
      '<p>Looks like you haven\'t added anything yet.</p>' +
      '<a href="02products.html"><i class="fa fa-store"></i> Browse Products</a>' +
      '</div>';
    updateSummary();
    return;
  }

  list.innerHTML = cart.map(function (item) {
    var qty = item.quantity || item.qty || 1;
    var key = item.cartId || item.id;
    var finalPrice = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
    var subtotal = finalPrice * qty;
    // sanitize display values
    var safeName = sanitize(item.name);
    var safeBrand = sanitize(item.brand || 'MFS Hardware');

    return '<div class="cart-item-card">' +
      '<div class="cart-item-img" onclick="window.location.href=\'03product.html?id=' + item.id + '\'">' +
      '<img loading="lazy" src="' + sanitize(item.image || '') + '" alt="' + safeName + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
      '</div>' +
      '<div class="cart-item-body">' +
      '<div class="cart-item-brand">' + safeBrand + '</div>' +
      '<div class="cart-item-name" onclick="window.location.href=\'03product.html?id=' + item.id + '\'">' + safeName + (item.variantLabel ? ' <small>(' + sanitize(item.variantLabel) + ')</small>' : '') + '</div>' +
      '<div class="cart-item-price-row">' +
      '<span class="cart-item-price">KES ' + finalPrice.toLocaleString() + '</span>' +
      (item.discount ? '<span class="cart-item-old">KES ' + Number(item.price).toLocaleString() + '</span>' : '') +
      (item.discount ? '<span class="cart-item-disc">-' + item.discount + '%</span>' : '') +
      '</div>' +
      '<div class="cart-item-controls">' +
      '<div class="cart-qty-ctrl">' +
      '<button onclick="changeCartQty(\'' + key + '\',-1)"><i class="fa fa-minus"></i></button>' +
      '<span>' + qty + '</span>' +
      '<button onclick="changeCartQty(\'' + key + '\',1)"><i class="fa fa-plus"></i></button>' +
      '</div>' +
      '<button class="cart-item-remove" onclick="removeFromCart(\'' + key + '\')">' +
      '<i class="fa fa-trash"></i> Remove</button>' +
      '</div></div>' +
      '<div class="cart-item-subtotal">' +
      '<span class="cart-item-sub-label">Subtotal</span>' +
      '<span class="cart-item-sub-amount">KES ' + subtotal.toLocaleString() + '</span>' +
      '</div></div>';
  }).join('');

  updateSummary();
}

// ===== CHANGE QTY =====
function changeCartQty(key, delta) {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var item = cart.find(function (c) { return String(c.cartId || c.id) === String(key); });
  if (!item) return;

  var product = products.find(function (p) { return String(p.id) === String(item.id); });
  var maxStock = (product && product.stock !== undefined) ? product.stock : 99;
  var newQty = (item.quantity || item.qty || 1) + delta;

  if (newQty < 1) { removeFromCart(key); return; }
  if (newQty > maxStock) { showToast('Only ' + maxStock + ' in stock'); return; }

  item.quantity = newQty;
  delete item.qty;
  saveCart(cart);
  renderCart();
}

// ===== REMOVE ITEM =====
function removeFromCart(key) {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  cart = cart.filter(function (c) { return String(c.cartId || c.id) !== String(key); });
  saveCart(cart);
  renderCart();
  showToast('Item removed from cart');
}

// ===== ORDER SUMMARY =====
function updateSummary() {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];

  var subtotal = cart.reduce(function (s, item) {
    var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
    return s + price * (item.quantity || item.qty || 1);
  }, 0);

  var totalItems = cart.reduce(function (s, i) { return s + (i.quantity || i.qty || 1); }, 0);
  var selected = document.querySelector('input[name="delivery"]:checked');
  var deliveryFee = selected ? parseInt(selected.value) : 0;
  var total = subtotal + deliveryFee;

  var set = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
  set('summarySubtotal', subtotal.toLocaleString());
  set('summaryItemCount', totalItems);
  set('summaryDeliveryText', deliveryFee === 0 ? 'FREE' : 'KES ' + deliveryFee.toLocaleString());
  set('summaryTotal', total.toLocaleString());
}

// ===== VALIDATE STOCK =====
function validateCartStock(cart) {
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var changed = false;

  cart = cart.filter(function (item) {
    var product = products.find(function (p) { return String(p.id) === String(item.id); });
    if (!product) { changed = true; return false; }
    if (product.active === false) { changed = true; return false; }
    if (product.stock !== undefined && product.stock <= 0) {
      showToast(item.name + ' is out of stock and was removed');
      changed = true; return false;
    }
    var qty = item.quantity || item.qty || 1;
    if (item.quantity === undefined && item.qty !== undefined) {
      item.quantity = qty;
      delete item.qty;
      changed = true;
    }
    if (product.stock !== undefined && qty > product.stock) {
      item.quantity = product.stock; changed = true;
    }
    return true;
  });

  if (changed) saveCart(cart);
  return cart;
}

// ===== PROCEED TO CHECKOUT =====
function proceedToCheckout() {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  if (cart.length === 0) { showToast('⚠️ Your cart is empty'); return; }

  var selected = document.querySelector('input[name="delivery"]:checked');
  if (selected) {
    localStorage.setItem('deliveryFee', selected.value);
    var label = selected.closest('label') && selected.closest('label').querySelector('.delivery-option-name');
    localStorage.setItem('deliveryType', label ? label.textContent : 'Store Pickup');
  }

  window.location.href = '05checkout.html';
}