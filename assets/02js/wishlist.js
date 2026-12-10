// =============================================
//   MFS HARDWARE — wishlist.js
//   assets/02js/wishlist.js   (NEW FILE — CREATE IT)
// =============================================

document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();
  renderWishlist();
});


// ===========================
// RENDER WISHLIST
// ===========================
function renderWishlist() {
  var wishlistIds = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var sort = (document.getElementById('wlSort') || {}).value || 'recent';
  var grid = document.getElementById('wlGrid');
  var empty = document.getElementById('wlEmpty');
  var badge = document.getElementById('wlCountBadge');
  var suggest = document.getElementById('wlSuggestSection');

  if (!grid) return;

  // Enrich with full product data
  var items = wishlistIds.map(function (id, idx) {
    var p = products.find(function (x) { return String(x.id) === String(id); });
    return p ? Object.assign({}, p, { _wishIdx: idx }) : null;
  }).filter(Boolean);

  if (badge) badge.textContent = items.length + ' item' + (items.length !== 1 ? 's' : '');

  if (items.length === 0) {
    grid.innerHTML = '';
    if (empty) empty.style.display = 'flex';
    if (suggest) suggest.style.display = 'none';
    renderSuggestions([]);
    return;
  }

  if (empty) empty.style.display = 'none';

  // Sort
  if (sort === 'price-low') items.sort(function (a, b) { return getPrice(a) - getPrice(b); });
  else if (sort === 'price-high') items.sort(function (a, b) { return getPrice(b) - getPrice(a); });
  else if (sort === 'name') items.sort(function (a, b) { return a.name.localeCompare(b.name); });
  // 'recent' = default order (reverse of saved)

  grid.innerHTML = items.map(function (p) {
    var finalPrice = getPrice(p);
    var inStock = p.stock === undefined || p.stock > 0;
    var lowStock = p.stock !== undefined && p.stock > 0 && p.stock <= 5;

    return '<div class="wl-item-card" id="wli-' + p.id + '">' +
      '<button class="wl-remove-btn" onclick="removeFromWishlist(\'' + p.id + '\')" title="Remove from Wishlist">' +
      '<i class="fa fa-times"></i></button>' +
      (p.discount ? '<span class="wl-disc-badge">-' + p.discount + '%</span>' : '') +
      (p.flash ? '<span class="wl-flash-badge">⚡ Flash</span>' : '') +
      '<div class="wl-item-img" onclick="window.location.href=\'03product.html?id=' + p.id + '\'">' +
      '<img loading="lazy" src="' + sanitize(p.image || '') + '" alt="' + sanitize(p.name) + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
      '</div>' +
      '<div class="wl-item-body">' +
      (p.brand ? '<div class="wl-item-brand">' + sanitize(p.brand) + '</div>' : '') +
      '<div class="wl-item-name" onclick="window.location.href=\'03product.html?id=' + p.id + '\'">' + sanitize(p.name) + '</div>' +
      '<div class="wl-item-stars">' + renderStars(p.rating) + (p.reviews ? ' <span>(' + p.reviews + ')</span>' : '') + '</div>' +
      '<div class="wl-item-price-row">' +
      '<span class="wl-item-price">KES ' + finalPrice.toLocaleString() + '</span>' +
      (p.discount ? '<span class="wl-item-old">KES ' + Number(p.price).toLocaleString() + '</span>' : '') +
      '</div>' +
      '<div class="wl-stock-tag ' + (inStock ? (lowStock ? 'wl-stock-low' : 'wl-stock-ok') : 'wl-stock-out') + '">' +
      (inStock ? (lowStock ? '<i class="fa fa-exclamation-triangle"></i> Only ' + p.stock + ' left' : '<i class="fa fa-check-circle"></i> In Stock') : '<i class="fa fa-times-circle"></i> Out of Stock') +
      '</div>' +
      '</div>' +
      '<div class="wl-item-footer">' +
      '<button class="wl-cart-btn" onclick="addWishlistItemToCart(\'' + p.id + '\')" ' + (!inStock ? 'disabled' : '') + '>' +
      '<i class="fa fa-shopping-cart"></i> ' + (inStock ? 'Add to Cart' : 'Out of Stock') +
      '</button>' +
      '<a href="03product.html?id=' + p.id + '" class="wl-view-btn"><i class="fa fa-eye"></i></a>' +
      '</div></div>';
  }).join('');

  if (suggest) suggest.style.display = 'block';
  renderSuggestions(items);
}


// ===========================
// REMOVE FROM WISHLIST
// ===========================
function removeFromWishlist(id) {
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  wl = wl.filter(function (x) { return String(x) !== String(id); });
  localStorage.setItem('mfsWishlist', JSON.stringify(wl));

  // Animate card out
  var card = document.getElementById('wli-' + id);
  if (card) {
    card.style.transition = 'all 0.3s';
    card.style.opacity = '0';
    card.style.transform = 'scale(0.9)';
    setTimeout(renderWishlist, 320);
  } else {
    renderWishlist();
  }
  showToast('Removed from wishlist');
}


// ===========================
// ADD ALL TO CART
// ===========================
function addAllToCart() {
  var wishlistIds = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var added = 0;

  wishlistIds.forEach(function (id) {
    var p = products.find(function (x) { return String(x.id) === String(id); });
    if (!p || p.stock <= 0 || p.active === false) return;

    var existing = cart.find(function (c) { return String(c.id) === String(id); });
    if (existing) {
      if (existing.quantity < p.stock) { existing.quantity++; added++; }
    } else {
      cart.push({ id: p.id, name: p.name, brand: p.brand, image: p.image, price: p.price, discount: p.discount, quantity: 1, stock: p.stock });
      added++;
    }
  });

  if (added > 0) {
    saveCart(cart);
    showToast('✅ ' + added + ' item' + (added !== 1 ? 's' : '') + ' added to cart');
  } else {
    showToast('⚠️ No available items to add');
  }
}


// ===========================
// ADD SINGLE ITEM TO CART
// ===========================
function addWishlistItemToCart(id) {
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var p = products.find(function (x) { return String(x.id) === String(id); });
  if (!p || p.stock <= 0) { showToast('⚠️ Out of stock'); return; }

  var existing = cart.find(function (c) { return String(c.id) === String(id); });
  if (existing) {
    if (existing.quantity < p.stock) { existing.quantity++; }
    else { showToast('⚠️ Max stock reached'); return; }
  } else {
    cart.push({ id: p.id, name: p.name, brand: p.brand, image: p.image, price: p.price, discount: p.discount, quantity: 1, stock: p.stock });
  }

  saveCart(cart);
  showToast('✅ Added to cart!');
}


// ===========================
// CLEAR WISHLIST
// ===========================
function clearWishlist() {
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  if (wl.length === 0) { showToast('Wishlist is already empty'); return; }
  if (!confirm('Remove all ' + wl.length + ' items from your wishlist?')) return;
  localStorage.setItem('mfsWishlist', JSON.stringify([]));
  renderWishlist();
  showToast('Wishlist cleared');
}


// ===========================
// TOGGLE WISHLIST (used from product cards across site)
// ===========================
function toggleWishlist(id, btn) {
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var idx = wl.findIndex(function (x) { return String(x) === String(id); });

  if (idx === -1) {
    wl.unshift(id); // add to front = recently added first
    if (btn) { btn.classList.add('wished'); btn.title = 'Remove from Wishlist'; }
    showToast('❤️ Added to wishlist');
  } else {
    wl.splice(idx, 1);
    if (btn) { btn.classList.remove('wished'); btn.title = 'Add to Wishlist'; }
    showToast('Removed from wishlist');
  }

  localStorage.setItem('mfsWishlist', JSON.stringify(wl));
  // Update wishlist count in header if present
  var wlBadge = document.getElementById('wishlist-count');
  if (wlBadge) wlBadge.textContent = wl.length;
}


// ===========================
// SUGGESTIONS
// ===========================
function renderSuggestions(wishItems) {
  var suggestGrid = document.getElementById('wlSuggestGrid');
  var suggestSection = document.getElementById('wlSuggestSection');
  if (!suggestGrid) return;

  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var wishIds = (JSON.parse(localStorage.getItem('mfsWishlist')) || []).map(String);

  // Suggest from same categories as wishlist items, excluding items already in wishlist
  var cats = wishItems.map(function (p) { return p.category; }).filter(Boolean);
  var suggestions = products.filter(function (p) {
    return !wishIds.includes(String(p.id)) && p.active !== false && p.stock > 0 && cats.includes(p.category);
  }).slice(0, 5);

  // If not enough, fill with other products
  if (suggestions.length < 5) {
    var more = products.filter(function (p) {
      return !wishIds.includes(String(p.id)) && p.active !== false && p.stock > 0 &&
        !suggestions.find(function (s) { return s.id === p.id; });
    }).slice(0, 5 - suggestions.length);
    suggestions = suggestions.concat(more);
  }

  if (suggestions.length === 0) { if (suggestSection) suggestSection.style.display = 'none'; return; }
  if (suggestSection) suggestSection.style.display = 'block';

  suggestGrid.innerHTML = suggestions.map(function (p) {
    var finalPrice = getPrice(p);
    var inWl = wishIds.includes(String(p.id));
    return '<div class="product-card" onclick="window.location.href=\'03product.html?id=' + p.id + '\'">' +
      (p.discount ? '<span class="p-disc-badge">-' + p.discount + '%</span>' : '') +
      '<div class="p-img-wrap"><img src="' + sanitize(p.image || '') + '" onerror="this.src=\'assets/03images/placeholder.svg\'" alt="' + sanitize(p.name) + '"></div>' +
      '<div class="p-card-body">' +
      (p.brand ? '<div class="p-brand">' + sanitize(p.brand) + '</div>' : '') +
      '<div class="p-name">' + sanitize(p.name) + '</div>' +
      '<div class="p-price-row">' +
      '<span class="p-price">KES ' + finalPrice.toLocaleString() + '</span>' +
      (p.discount ? '<span class="p-old">KES ' + Number(p.price).toLocaleString() + '</span>' : '') +
      '</div>' +
      '<div class="p-stars">' + renderStars(p.rating) + '</div>' +
      '</div>' +
      '<div class="p-card-footer">' +
      '<button class="p-wish' + (inWl ? ' wished' : '') + '" onclick="event.stopPropagation();toggleWishlist(\'' + p.id + '\',this)"><i class="fa fa-heart"></i></button>' +
      '<button class="p-cart-btn" onclick="event.stopPropagation();addToCart(\'' + p.id + '\')"><i class="fa fa-cart-plus"></i> Add</button>' +
      '</div></div>';
  }).join('');
}


// ===========================
// HELPERS
// ===========================
function getPrice(p) {
  return p.discount ? Math.round(p.price * (1 - p.discount / 100)) : Number(p.price);
}

// addToCart is defined in cart.js which is loaded on cart page.
// On wishlist page we define a simple version:
function addToCart(id) {
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var p = products.find(function (x) { return String(x.id) === String(id); });
  if (!p || p.stock <= 0) { showToast('⚠️ Out of stock'); return; }

  var existing = cart.find(function (c) { return String(c.id) === String(id); });
  if (existing) {
    if (existing.quantity < p.stock) existing.quantity++;
    else { showToast('⚠️ Max stock reached'); return; }
  } else {
    cart.push({ id: p.id, name: p.name, brand: p.brand, image: p.image, price: p.price, discount: p.discount, quantity: 1, stock: p.stock });
  }
  saveCart(cart);
  showToast('✅ Added to cart!');
}