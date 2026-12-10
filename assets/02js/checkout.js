// =============================================
//   MFS HARDWARE — checkout.js
//   assets/02js/checkout.js
//   SELECT ALL → DELETE → PASTE THIS
// =============================================
// NOTE: formatFullName, isValidKenyanPhone, sanitize
//       are all defined in core.js — do NOT redeclare here

var currentStep = 1;
var selectedPayment = 'mpesa';

document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();

  // Pre-fill delivery from cart page
  var savedFee = localStorage.getItem('deliveryFee');
  if (savedFee !== null) {
    var radios = document.querySelectorAll('input[name="chk-delivery"]');
    radios.forEach(function (r) { if (r.value === savedFee) r.checked = true; });
  }

  // Auto-fill MPesa field from customer phone
  var custPhone = document.getElementById('customer-phone');
  var mpesaPhone = document.getElementById('mpesa-phone');
  if (custPhone && mpesaPhone) {
    custPhone.addEventListener('blur', function () {
      if (!mpesaPhone.value) mpesaPhone.value = custPhone.value;
    });
  }

  loadCheckoutSummary();
  updateCheckoutSummary();
});


// ===== STEP NAV =====
function goToStep(step) {
  if (step > currentStep) {
    if (currentStep === 1 && !validateStep1()) return;
    if (currentStep === 2 && !validateStep2()) return;
  }

  var current = document.getElementById('step-' + currentStep);
  var next = document.getElementById('step-' + step);
  if (current) current.style.display = 'none';
  if (next) next.style.display = 'block';

  for (var i = 1; i <= 3; i++) {
    var ind = document.getElementById('step-ind-' + i);
    if (!ind) continue;
    ind.classList.remove('active', 'done');
    if (i < step) ind.classList.add('done');
    if (i === step) ind.classList.add('active');
  }

  currentStep = step;
  if (step === 3) buildReviewStep();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}


// ===== VALIDATE STEP 1 =====
function validateStep1() {
  var valid = true;
  var name = document.getElementById('customer-name').value.trim();
  var phone = document.getElementById('customer-phone').value.trim();
  var location = document.getElementById('customer-location').value.trim();

  clearErr('err-name');
  clearErr('err-phone');
  clearErr('err-location');

  if (!name || name.length < 3) { setErr('err-name', 'customer-name', 'Please enter your full name'); valid = false; }
  if (!isValidKenyanPhone(phone)) { setErr('err-phone', 'customer-phone', 'Enter a valid number (07XXXXXXXX)'); valid = false; }
  if (!location) { setErr('err-location', 'customer-location', 'Please enter your delivery area'); valid = false; }
  return valid;
}


// ===== VALIDATE STEP 2 =====
function validateStep2() {
  if (selectedPayment === 'mpesa') {
    var phone = document.getElementById('mpesa-phone').value.trim();
    clearErr('err-mpesa');
    if (!isValidKenyanPhone(phone)) { setErr('err-mpesa', 'mpesa-phone', 'Enter a valid MPesa number (07XXXXXXXX)'); return false; }
  }
  return true;
}

function setErr(errId, inputId, msg) {
  var el = document.getElementById(errId); if (el) el.textContent = msg;
  var inp = document.getElementById(inputId); if (inp) inp.classList.add('error');
}
function clearErr(errId) {
  var el = document.getElementById(errId); if (el) el.textContent = '';
}


// ===== SELECT PAYMENT =====
function selectPayment(type) {
  selectedPayment = type;
  document.querySelectorAll('.payment-method-card').forEach(function (c) { c.classList.remove('active'); });
  var card = document.getElementById('pm-' + type);
  if (card) { card.classList.add('active'); var r = card.querySelector('input[type="radio"]'); if (r) r.checked = true; }
  ['mpesa', 'cash', 'whatsapp'].forEach(function (t) {
    var b = document.getElementById(t + '-body'); if (b) b.style.display = t === type ? 'block' : 'none';
  });
}


// ===== BUILD REVIEW STEP =====
function buildReviewStep() {
  var name = formatFullName(document.getElementById('customer-name').value.trim());
  var phone = document.getElementById('customer-phone').value.trim();
  var location = document.getElementById('customer-location').value.trim();
  var notes = document.getElementById('order-notes').value.trim();

  var deliveryRadio = document.querySelector('input[name="chk-delivery"]:checked');
  var deliveryFee = deliveryRadio ? parseInt(deliveryRadio.value) : 0;
  var deliveryLabel = deliveryRadio ? (deliveryRadio.getAttribute('data-label') || 'Store Pickup') : 'Store Pickup';

  var paymentLabels = { mpesa: 'MPesa', cash: 'Cash on Delivery / Pickup', whatsapp: 'WhatsApp Order' };
  var paymentLabel = paymentLabels[selectedPayment] || 'MPesa';
  var mpesaNum = selectedPayment === 'mpesa' ? (document.getElementById('mpesa-phone') || {}).value : '';

  var delivEl = document.getElementById('review-delivery-details');
  if (delivEl) delivEl.innerHTML = rRow('Name', name) + rRow('Phone', phone) + rRow('Location', location) +
    rRow('Delivery', deliveryLabel + (deliveryFee > 0 ? ' — KES ' + deliveryFee.toLocaleString() : ' — FREE')) +
    (notes ? rRow('Notes', notes) : '');

  var payEl = document.getElementById('review-payment-details');
  if (payEl) payEl.innerHTML = rRow('Method', paymentLabel) + (mpesaNum ? rRow('MPesa No.', mpesaNum) : '');

  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var itemsEl = document.getElementById('review-items');
  if (itemsEl) {
    itemsEl.innerHTML = cart.map(function (item) {
      var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
      return '<div class="review-item-row">' +
        '<img class="review-item-img" src="' + sanitize(item.image || '') + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
        '<div class="review-item-name">' + sanitize(item.name) + '<span class="review-item-qty">Qty: ' + item.quantity + '</span></div>' +
        '<span class="review-item-price">KES ' + (price * item.quantity).toLocaleString() + '</span></div>';
    }).join('');
  }
}

function rRow(label, value) {
  return '<div class="review-detail-row"><span class="review-detail-label">' + sanitize(label) +
    '</span><span class="review-detail-value">' + sanitize(String(value)) + '</span></div>';
}


// ===== CHECKOUT SUMMARY (right panel) =====
function loadCheckoutSummary() {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var list = document.getElementById('chk-items-list');
  if (!list) return;
  list.innerHTML = cart.map(function (item) {
    var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
    return '<div class="chk-item-row">' +
      '<img class="chk-item-img" src="' + sanitize(item.image || '') + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
      '<div class="chk-item-info"><span class="chk-item-name">' + sanitize(item.name) + '</span><span class="chk-item-qty">x' + item.quantity + '</span></div>' +
      '<span class="chk-item-price">KES ' + (price * item.quantity).toLocaleString() + '</span></div>';
  }).join('');
}

function updateCheckoutSummary() {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var subtotal = cart.reduce(function (s, item) {
    var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
    return s + price * item.quantity;
  }, 0);
  var deliveryRadio = document.querySelector('input[name="chk-delivery"]:checked');
  var fee = deliveryRadio ? parseInt(deliveryRadio.value) : 0;
  var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
  set('chk-subtotal', subtotal.toLocaleString());
  set('chk-delivery-text', fee === 0 ? 'FREE' : 'KES ' + fee.toLocaleString());
  set('chk-total', (subtotal + fee).toLocaleString());
}


// ===== PLACE ORDER =====
function placeOrder() {
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  if (cart.length === 0) { showToast('⚠️ Your cart is empty'); return; }

  var name = formatFullName(document.getElementById('customer-name').value.trim());
  var phone = document.getElementById('customer-phone').value.trim();
  var location = document.getElementById('customer-location').value.trim();
  var notes = document.getElementById('order-notes').value.trim();

  var deliveryRadio = document.querySelector('input[name="chk-delivery"]:checked');
  var deliveryFee = deliveryRadio ? parseInt(deliveryRadio.value) : 0;
  var deliveryLabel = deliveryRadio ? (deliveryRadio.getAttribute('data-label') || 'Store Pickup') : 'Store Pickup';

  var paymentLabels = { mpesa: 'MPesa', cash: 'Cash on Delivery', whatsapp: 'WhatsApp Order' };
  var paymentLabel = paymentLabels[selectedPayment] || 'MPesa';
  var mpesaNum = selectedPayment === 'mpesa' ? (document.getElementById('mpesa-phone') || {}).value : '';

  var subtotal = cart.reduce(function (s, item) {
    var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
    return s + price * (item.quantity || item.qty || 1);
  }, 0);

  var total = subtotal + deliveryFee;
  var orderNum = 'MFS-' + Date.now().toString().slice(-6);

  // Reduce stock in local cache
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  cart.forEach(function (cartItem) {
    var q = cartItem.quantity || cartItem.qty || 1;
    var p = products.find(function (x) { return String(x.id) === String(cartItem.id); });
    if (p && p.stock !== undefined) p.stock = Math.max(0, p.stock - q);
  });
  localStorage.setItem('mfsProducts', JSON.stringify(products));
  localStorage.setItem('products', JSON.stringify(products));

  // Save order — consistent field names used by admin.js & Firestore
  var newOrder = {
    id: orderNum,
    date: new Date().toLocaleDateString('en-GB'),
    name: name,
    phone: phone,
    location: location,
    notes: notes,
    delivery: deliveryLabel,
    deliveryFee: deliveryFee,
    payment: paymentLabel,
    mpesaPhone: mpesaNum,
    items: cart,
    subtotal: subtotal,
    total: total,
    status: 'Pending'
  };
  var orders = JSON.parse(localStorage.getItem('orders')) || [];
  orders.push(newOrder);
  localStorage.setItem('orders', JSON.stringify(orders));
  if (window.MFS && window.MFS.orders && typeof window.MFS.orders.save === 'function') {
    window.MFS.orders.save(newOrder).catch(function (err) {
      console.warn('Firestore order save fallback to localStorage:', err);
    });
  }
  if (window.MFS && window.MFS.customers && typeof window.MFS.customers.subscribe === 'function') {
    window.MFS.customers.subscribe({
      phone: phone,
      name: name,
      location: location,
      source: 'checkout',
      addOrderSpend: total
    }).catch(function () {});
  }

  // Clear cart
  localStorage.removeItem('mfsCart');
  localStorage.removeItem('cart');
  localStorage.removeItem('cartSavedAt');
  localStorage.removeItem('deliveryFee');
  localStorage.removeItem('deliveryType');
  updateCartCount();

  // Build WhatsApp message
  var waMsg = '*New Order — MFS Hardware Store*\n\n';
  waMsg += '*Order #:* ' + orderNum + '\n*Customer:* ' + name + '\n*Phone:* ' + phone;
  waMsg += '\n*Location:* ' + location + '\n*Delivery:* ' + deliveryLabel;
  waMsg += '\n*Payment:* ' + paymentLabel + (mpesaNum ? ' (' + mpesaNum + ')' : '') + '\n\n*Items:*\n';
  cart.forEach(function (item) {
    var q = item.quantity || item.qty || 1;
    var price = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : Number(item.price);
    waMsg += '- ' + item.name + ' x' + q + ' — KES ' + (price * q).toLocaleString() + '\n';
  });
  waMsg += '\n*Subtotal:* KES ' + subtotal.toLocaleString();
  waMsg += '\n*Delivery:* ' + (deliveryFee === 0 ? 'FREE' : 'KES ' + deliveryFee.toLocaleString());
  waMsg += '\n*TOTAL: KES ' + total.toLocaleString() + '*';
  if (notes) waMsg += '\n\n*Notes:* ' + notes;

  showSuccessScreen(orderNum, name, phone, deliveryLabel, paymentLabel, total, waMsg);
}

function showSuccessScreen(orderNum, name, phone, delivery, payment, total, waMsg) {
  var step3 = document.getElementById('step-3'); if (step3) step3.style.display = 'none';
  var success = document.getElementById('step-success'); if (success) success.style.display = 'block';

  var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
  set('successOrderNum', orderNum);

  var d = document.getElementById('successDetails');
  if (d) d.innerHTML =
    '<strong>Name:</strong> ' + sanitize(name) + '<br>' +
    '<strong>Phone:</strong> ' + sanitize(phone) + '<br>' +
    '<strong>Delivery:</strong> ' + sanitize(delivery) + '<br>' +
    '<strong>Payment:</strong> ' + sanitize(payment) + '<br>' +
    '<strong>Total:</strong> KES ' + total.toLocaleString();

  var waLink = document.getElementById('successWaLink');
  if (waLink) waLink.href = 'https://wa.me/254716356483?text=' + encodeURIComponent(waMsg);

  for (var i = 1; i <= 3; i++) {
    var ind = document.getElementById('step-ind-' + i);
    if (ind) { ind.classList.remove('active'); ind.classList.add('done'); }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}