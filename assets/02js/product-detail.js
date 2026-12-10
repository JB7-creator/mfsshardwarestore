// =============================================
//   MFS HARDWARE — product-detail.js
//   assets/02js/product-detail.js
//   NEW FILE — CREATE IT in assets/02js/
// =============================================

var PD = {
  product: null,          // full product object
  selectedVariant: null,  // currently selected variant (or null)
  currentImgIdx: 0,       // active thumbnail index
  reviewRating: 0,        // star picker value
  countdownTimer: null     // flash sale interval
};

// ================================================
// BOOT — runs on page load
// ================================================
document.addEventListener('DOMContentLoaded', function () {
  updateCartCount();

  var params = new URLSearchParams(window.location.search);
  var id = params.get('id');
  var variantSku = params.get('variant');

  function findAndRender(products) {
    // Normalize active field
    products = products.map(function(p) {
      if (p.active === undefined || p.active === null) p.active = true;
      return p;
    });

    var p = products.find(function (x) { return String(x.id) === String(id); });

    if (!p) {
      // Try Firestore direct fetch as last resort
      if (window.MFS && window.MFS.products) {
        MFS.products.getById(id).then(function(prod) {
          if (prod) {
            PD.product = prod;
            renderAll(prod, variantSku);
            setupZoom(); setupStickyBar(); setupStarPicker();
            setupCountdown(prod); loadRelatedProducts(prod); loadReviews(prod);
          } else {
            document.getElementById('pdName').textContent = 'Product not found';
            document.getElementById('bcName').textContent = 'Not found';
          }
        }).catch(function() {
          document.getElementById('pdName').textContent = 'Product not found';
        });
      } else {
        document.getElementById('pdName').textContent = 'Product not found';
        document.getElementById('bcName').textContent = 'Not found';
      }
      return;
    }

    PD.product = p;
    renderAll(p, variantSku);
    setupZoom();
    setupStickyBar();
    setupStarPicker();
    setupCountdown(p);
    loadRelatedProducts(p);
    loadReviews(p);
  }

  // Try window.allProducts first (set by firebase.js)
  if (window.allProducts && window.allProducts.length) {
    findAndRender(window.allProducts);
  } else {
    // Wait for Firebase to load products
    document.addEventListener('mfsProductsReady', function(e) {
      findAndRender(e.detail || []);
    });

    // Fallback: try localStorage cache after 2 seconds
    setTimeout(function() {
      if (PD.product) return; // already rendered
      var cached = JSON.parse(
        localStorage.getItem('mfsProducts') ||
        localStorage.getItem('products') || '[]'
      );
      if (cached.length) {
        findAndRender(cached);
        return;
      }
      // Last resort: fetch products.json
      fetch('data/products.json')
        .then(function(r) { return r.json(); })
        .then(function(p) { findAndRender(p); })
        .catch(function() {
          document.getElementById('pdName').textContent = 'Product not found';
        });
    }, 3000);
  }
});


// ================================================
// RENDER ALL
// ================================================
function renderAll(p, autoSelectVariantSku) {
  // Page title + breadcrumb
  document.title = p.name + ' — MFS Hardware';
  document.getElementById('pageTitle').textContent = p.name + ' — MFS Hardware';
  var bcCat = document.getElementById('bcCategory');
  var bcName = document.getElementById('bcName');
  if (bcCat) { bcCat.textContent = p.category || 'Products'; bcCat.href = '02products.html?category=' + encodeURIComponent(p.category || ''); }
  if (bcName) bcName.textContent = p.name;

  // Brand
  var brandEl = document.getElementById('pdBrand');
  if (brandEl) brandEl.textContent = p.brand || '';

  // Name
  document.getElementById('pdName').textContent = p.name;

  // SKU
  document.getElementById('pdSkuTag').textContent = 'SKU: ' + (p.sku || p.id || '—');

  // Variants
  if (p.variants && p.variants.length > 0) {
    renderVariants(p, autoSelectVariantSku);
  } else {
    document.getElementById('pdVariantsWrap').style.display = 'none';
    updatePriceBlock(p.price, p.discount, p.stock, p.unit);
    renderGallery([p.image], 0);
  }

  // Coverage calculator
  if (p.coverage) {
    document.getElementById('pdCoverageCalc').style.display = 'block';
    document.getElementById('pdCoverageLabel').textContent = p.coverageLabel || 'm² per box';
    document.getElementById('covNote').textContent =
      '1 ' + (p.unit || 'box') + ' covers ' + p.coverage + ' ' + (p.coverageLabel || 'm²');
  }

  // Flash sale bar
  if (p.flash && p.flashEnd && p.flashEnd > Date.now()) {
    document.getElementById('pdFlashBar').style.display = 'flex';
  }

  // WhatsApp ask button
  updateWaAskBtn();

  // See all category link
  var seeAll = document.getElementById('pdSeeAllCat');
  if (seeAll) seeAll.href = '02products.html?category=' + encodeURIComponent(p.category || '');

  // Wishlist button state
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var inWl = wl.some(function (x) { return String(x) === String(p.id); });
  updateWishBtn(inWl);

  // Rating row
  renderRatingRow(p);

  // Description
  var descEl = document.getElementById('pdDescription');
  if (descEl) descEl.textContent = p.description || 'No description available.';

  // Specs table
  renderSpecs(p);

  // Sticky bar info
  document.getElementById('pdStickyName').textContent = p.name;
  document.getElementById('pdStickyImg').src = p.image || '';
}


// ================================================
// GALLERY
// ================================================
function renderGallery(images, activeIdx) {
  var main = document.getElementById('pdMainImg');
  var thumbs = document.getElementById('pdThumbs');
  var badges = document.getElementById('pdImgBadges');
  var p = PD.product;

  // Only unique images
  images = images.filter(function (img) { return img && img.trim(); });
  if (images.length === 0) images = ['assets/03images/placeholder.svg'];

  PD.currentImgIdx = activeIdx || 0;
  main.src = images[PD.currentImgIdx];
  main.alt = p.name;

  // Zoom result background
  var zr = document.getElementById('pdZoomResult');
  if (zr) { zr.style.backgroundImage = 'url("' + images[PD.currentImgIdx] + '")'; }

  // Thumbnails — show only if more than 1 image
  if (images.length > 1) {
    thumbs.innerHTML = images.map(function (img, i) {
      return '<div class="pd-thumb ' + (i === PD.currentImgIdx ? 'active' : '') + '" onclick="setMainImg(' + i + ', ' + JSON.stringify(images) + ')">' +
        '<img loading="lazy" src="' + sanitize(img) + '" onerror="this.src=\'assets/03images/placeholder.svg\'" alt="View ' + (i + 1) + '">' +
        '</div>';
    }).join('');
  } else {
    thumbs.innerHTML = '';
  }

  // Badges
  var badgeHtml = '';
  if (p.flash && p.flashEnd > Date.now()) badgeHtml += '<span class="pd-badge flash">⚡ Flash Sale</span>';
  if (p.discount) badgeHtml += '<span class="pd-badge discount">-' + p.discount + '%</span>';
  if (p.newArrival) badgeHtml += '<span class="pd-badge new">New</span>';
  if (p.featured) badgeHtml += '<span class="pd-badge featured"><i class="fa fa-star"></i> Featured</span>';
  if (badges) badges.innerHTML = badgeHtml;
}

function setMainImg(idx, images) {
  var main = document.getElementById('pdMainImg');
  PD.currentImgIdx = idx;
  main.src = images[idx];
  // Update zoom
  var zr = document.getElementById('pdZoomResult');
  if (zr) zr.style.backgroundImage = 'url("' + images[idx] + '")';
  // Update active thumb
  document.querySelectorAll('.pd-thumb').forEach(function (t, i) {
    t.classList.toggle('active', i === idx);
  });
}


// ================================================
// VARIANTS
// ================================================
function renderVariants(p, autoSku) {
  var wrap = document.getElementById('pdVariantsWrap');
  var grid = document.getElementById('pdVariantsGrid');
  var label = document.getElementById('pdVariantsLabel');

  wrap.style.display = 'block';

  // Detect variant type for label
  var firstName = (p.variants[0] || {}).name || '';
  if (/\d+x\d+|cm|mm|inch|gauge|litre|ml|kg|bag/i.test(firstName)) {
    label.textContent = 'Select Size / Type:';
  } else {
    label.textContent = 'Select Option:';
  }

  grid.innerHTML = p.variants.map(function (v, i) {
    var inStock = v.stock > 0;
    return '<button class="pd-variant-btn ' + (!inStock ? 'pd-variant-out' : '') + '" ' +
      'data-idx="' + i + '" ' +
      'onclick="selectVariant(' + i + ')" ' +
      'title="' + sanitize(v.name) + (v.sku ? ' — SKU: ' + v.sku : '') + '">' +
      sanitize(v.name) +
      (v.stock > 0 && v.stock <= 5 ? '<span class="pd-variant-low">Only ' + v.stock + ' left</span>' : '') +
      (!inStock ? '<span class="pd-variant-out-label">Out of stock</span>' : '') +
      '</button>';
  }).join('');

  // Auto-select first in-stock variant, or deep-linked variant
  var startIdx = 0;
  if (autoSku) {
    var found = p.variants.findIndex(function (v) { return v.sku === autoSku; });
    if (found !== -1) startIdx = found;
  } else {
    // Find first in-stock variant
    var firstInStock = p.variants.findIndex(function (v) { return v.stock > 0; });
    if (firstInStock !== -1) startIdx = firstInStock;
  }
  selectVariant(startIdx);
}

function selectVariant(idx) {
  var p = PD.product;
  var v = p.variants[idx];
  if (!v) return;

  PD.selectedVariant = v;

  // Update active button
  document.querySelectorAll('.pd-variant-btn').forEach(function (btn, i) {
    btn.classList.toggle('active', i === idx);
  });

  // Update variant label to show selected name
  var label = document.getElementById('pdVariantsLabel');
  if (label) label.innerHTML = 'Selected: <strong>' + sanitize(v.name) + '</strong>';

  // Update SKU
  document.getElementById('pdSkuTag').textContent = 'SKU: ' + (v.sku || p.sku || '—');

  // Update price
  updatePriceBlock(v.price || p.price, p.discount, v.stock, v.unit || p.unit);

  // Update gallery — use variant image if available, else product image
  var images = v.image ? [v.image, p.image] : [p.image];
  // Filter duplicates
  images = images.filter(function (img, idx, arr) { return img && arr.indexOf(img) === idx; });
  renderGallery(images, 0);

  // Update qty max
  var qtyInput = document.getElementById('pdQty');
  if (qtyInput) {
    qtyInput.max = v.stock;
    if (parseInt(qtyInput.value) > v.stock) qtyInput.value = v.stock || 1;
  }

  // Update sticky bar price
  updateStickyPrice(v.price || p.price, p.discount);
  updateWaAskBtn();

  // Update coverage calc if needed
  if (p.coverage) calcCoverage();
}


// ================================================
// PRICE BLOCK
// ================================================
function updatePriceBlock(basePrice, discount, stock, unit) {
  var priceEl = document.getElementById('pdPrice');
  var oldEl = document.getElementById('pdOldPrice');
  var savingsEl = document.getElementById('pdSavings');
  var stockRow = document.getElementById('pdStockRow');
  var unitLabel = document.getElementById('pdUnitLabel');
  var atcBtn = document.getElementById('pdAtcBtn');
  var buyBtn = document.getElementById('pdBuyBtn');

  var finalPrice = discount ? Math.round(basePrice * (1 - discount / 100)) : basePrice;

  priceEl.textContent = 'KES ' + Number(finalPrice).toLocaleString();

  if (discount) {
    oldEl.style.display = 'inline';
    oldEl.textContent = 'KES ' + Number(basePrice).toLocaleString();
    var saved = basePrice - finalPrice;
    savingsEl.style.display = 'inline-flex';
    savingsEl.textContent = 'You save KES ' + saved.toLocaleString();
  } else {
    oldEl.style.display = 'none';
    savingsEl.style.display = 'none';
  }

  // Unit label
  if (unitLabel && unit) unitLabel.textContent = 'per ' + unit;

  // Stock row
  if (stockRow) {
    if (stock <= 0) {
      stockRow.innerHTML = '<span class="pd-stock-out"><i class="fa fa-times-circle"></i> Out of Stock</span>';
      if (atcBtn) { atcBtn.disabled = true; atcBtn.textContent = 'Out of Stock'; }
      if (buyBtn) { buyBtn.disabled = true; }
    } else if (stock <= 5) {
      stockRow.innerHTML = '<span class="pd-stock-low"><i class="fa fa-exclamation-triangle"></i> Hurry! Only ' + stock + ' left in stock</span>';
      if (atcBtn) { atcBtn.disabled = false; atcBtn.innerHTML = '<i class="fa fa-shopping-cart"></i> Add to Cart'; }
      if (buyBtn) buyBtn.disabled = false;
    } else {
      stockRow.innerHTML = '<span class="pd-stock-ok"><i class="fa fa-check-circle"></i> In Stock (' + stock + ' available)</span>';
      if (atcBtn) { atcBtn.disabled = false; atcBtn.innerHTML = '<i class="fa fa-shopping-cart"></i> Add to Cart'; }
      if (buyBtn) buyBtn.disabled = false;
    }
  }
}


// ================================================
// RATING ROW
// ================================================
function renderRatingRow(p) {
  var starsEl = document.getElementById('pdStars');
  var countEl = document.getElementById('pdReviewCount');
  var ratingNumEl = document.getElementById('pdRatingNum');
  var ratingSumStarsEl = document.getElementById('pdRatingSumStars');
  var ratingTotalEl = document.getElementById('pdRatingTotal');
  var tabBadge = document.getElementById('reviewTabBadge');

  var reviews = p.userReviews || [];
  var avg = reviews.length
    ? (reviews.reduce(function (s, r) { return s + r.rating; }, 0) / reviews.length)
    : (p.rating || 0);
  var count = reviews.length || p.reviews || 0;

  var starsHtml = renderStars(Math.round(avg));
  if (starsEl) starsEl.innerHTML = starsHtml + ' <span class="pd-rating-val">' + avg.toFixed(1) + '</span>';
  if (countEl) { countEl.textContent = count + ' review' + (count !== 1 ? 's' : ''); }
  if (ratingNumEl) ratingNumEl.textContent = avg.toFixed(1);
  if (ratingSumStarsEl) ratingSumStarsEl.innerHTML = starsHtml;
  if (ratingTotalEl) ratingTotalEl.textContent = count + ' review' + (count !== 1 ? 's' : '');
  if (tabBadge) tabBadge.textContent = count;
}


// ================================================
// SPECS TABLE
// ================================================
function renderSpecs(p) {
  var tbody = document.querySelector('#pdSpecsTable tbody');
  var empty = document.getElementById('pdSpecsEmpty');
  if (!tbody) return;

  var specs = p.specs;
  var hasSpecs = specs && typeof specs === 'object' && Object.keys(specs).length > 0;

  if (!hasSpecs) {
    if (empty) empty.style.display = 'block';
    tbody.innerHTML = '';
    return;
  }

  tbody.innerHTML = Object.entries(specs).map(function (entry, i) {
    return '<tr class="' + (i % 2 === 0 ? 'pd-spec-even' : '') + '">' +
      '<td class="pd-spec-key">' + sanitize(entry[0]) + '</td>' +
      '<td class="pd-spec-val">' + sanitize(entry[1]) + '</td>' +
      '</tr>';
  }).join('');

  if (empty) empty.style.display = 'none';
}


// ================================================
// TABS
// ================================================
function switchTab(name, btn) {
  document.querySelectorAll('.pd-tab').forEach(function (t) { t.classList.remove('active'); });
  document.querySelectorAll('.pd-tab-pane').forEach(function (p) { p.style.display = 'none'; });
  if (btn) btn.classList.add('active');
  var pane = document.getElementById('tab-' + name);
  if (pane) pane.style.display = 'block';
}


// ================================================
// QUANTITY CONTROL
// ================================================
function changeQty(delta) {
  var input = document.getElementById('pdQty');
  if (!input) return;
  var val = parseInt(input.value) || 1;
  var max = getActiveStock();
  val = Math.max(1, Math.min(val + delta, max));
  input.value = val;
}

function getActiveStock() {
  if (PD.selectedVariant) return PD.selectedVariant.stock || 0;
  return PD.product ? PD.product.stock || 0 : 0;
}

function getActivePrice() {
  var p = PD.product;
  var base = PD.selectedVariant ? (PD.selectedVariant.price || p.price) : p.price;
  return p.discount ? Math.round(base * (1 - p.discount / 100)) : base;
}


// ================================================
// ADD TO CART
// ================================================
function pdAddToCart() {
  var p = PD.product;
  var v = PD.selectedVariant;
  var qty = parseInt(document.getElementById('pdQty').value) || 1;
  var stock = getActiveStock();

  if (stock <= 0) { showToast('⚠️ Out of stock'); return; }
  if (qty > stock) { showToast('⚠️ Only ' + stock + ' available'); return; }

  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];

  // Cart item ID = product id + variant sku (so same product in different sizes = different cart rows)
  var cartId = v ? p.id + '|' + v.sku : p.id;
  var existing = cart.find(function (c) { return c.cartId === cartId; });

  if (existing) {
    var newQty = existing.quantity + qty;
    if (newQty > stock) { showToast('⚠️ Only ' + stock + ' available total'); return; }
    existing.quantity = newQty;
  } else {
    cart.push({
      cartId: cartId,
      id: p.id,
      name: p.name + (v ? ' — ' + v.name : ''),
      brand: p.brand || '',
      image: (v && v.image) ? v.image : p.image,
      price: v ? (v.price || p.price) : p.price,
      discount: p.discount || 0,
      quantity: qty,
      stock: stock,
      sku: v ? (v.sku || p.sku) : (p.sku || ''),
      variantName: v ? v.name : '',
      unit: v ? (v.unit || p.unit) : (p.unit || 'piece')
    });
  }

  saveCart(cart);
  updateCartCount();

  // Show in-page feedback
  var btn = document.getElementById('pdAtcBtn');
  if (btn) {
    btn.innerHTML = '<i class="fa fa-check"></i> Added!';
    btn.style.background = '#22c55e';
    setTimeout(function () {
      btn.innerHTML = '<i class="fa fa-shopping-cart"></i> Add to Cart';
      btn.style.background = '';
    }, 1800);
  }

  // Show view cart in sticky bar
  var stickyView = document.getElementById('pdStickyViewCart');
  if (stickyView) stickyView.style.display = 'inline-flex';

  showToast('✅ Added to cart!');
}

function pdBuyNow() {
  pdAddToCart();
  setTimeout(function () { window.location.href = '04cart.html'; }, 400);
}


// ================================================
// WISHLIST
// ================================================
function pdToggleWishlist() {
  var p = PD.product;
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var idx = wl.findIndex(function (x) { return String(x) === String(p.id); });

  if (idx === -1) {
    wl.unshift(String(p.id));
    updateWishBtn(true);
    showToast('❤️ Added to wishlist');
  } else {
    wl.splice(idx, 1);
    updateWishBtn(false);
    showToast('Removed from wishlist');
  }
  localStorage.setItem('mfsWishlist', JSON.stringify(wl));
}

function updateWishBtn(inWl) {
  var icon = document.getElementById('pdWishIcon');
  var text = document.getElementById('pdWishText');
  var btn = document.getElementById('pdWishBtn');
  if (!icon || !text || !btn) return;
  if (inWl) {
    icon.style.color = '#ef4444';
    text.textContent = 'Saved to Wishlist';
    btn.classList.add('wished');
  } else {
    icon.style.color = '';
    text.textContent = 'Add to Wishlist';
    btn.classList.remove('wished');
  }
}


// ================================================
// WHATSAPP ASK BUTTON
// ================================================
function updateWaAskBtn() {
  var p = PD.product;
  var v = PD.selectedVariant;
  var price = getActivePrice();
  var name = p.name + (v ? ' (' + v.name + ')' : '');
  var msg = 'Hi MFS Hardware, I am interested in:\n*' + name + '*\nSKU: ' + (v ? v.sku : p.sku || p.id) + '\nPrice: KES ' + price.toLocaleString() + '\n\nIs this available?';
  var btn = document.getElementById('pdWaAsk');
  if (btn) btn.href = 'https://wa.me/254716356483?text=' + encodeURIComponent(msg);
}


// ================================================
// COVERAGE CALCULATOR
// ================================================
function calcCoverage() {
  var p = PD.product;
  if (!p.coverage) return;

  var len = parseFloat(document.getElementById('covLen').value) || 0;
  var wid = parseFloat(document.getElementById('covWid').value) || 0;
  var area = len * wid;
  var coverage = PD.selectedVariant
    ? (PD.selectedVariant.coverage || p.coverage)
    : p.coverage;

  var boxes = area > 0 ? Math.ceil(area / coverage) : 0;
  var waste = Math.ceil(boxes * 1.1); // 10% waste recommendation

  document.getElementById('covArea').textContent = area.toFixed(2) + ' m²';
  document.getElementById('covBoxes').textContent = boxes > 0
    ? boxes + ' box' + (boxes !== 1 ? 'es' : '') + ' (+ ' + (waste - boxes) + ' spare recommended)'
    : '—';

  // Auto-fill qty
  if (boxes > 0) {
    var qtyInput = document.getElementById('pdQty');
    if (qtyInput) qtyInput.value = waste;
  }
}


// ================================================
// ZOOM
// ================================================
function setupZoom() {
  var wrap = document.getElementById('pdMainImgWrap');
  var lens = document.getElementById('pdZoomLens');
  var result = document.getElementById('pdZoomResult');
  var img = document.getElementById('pdMainImg');

  if (!wrap || !lens || !result || !img) return;

  // Only on desktop
  if (window.innerWidth < 900) return;

  var zoomLevel = 2.5;

  wrap.addEventListener('mouseenter', function () {
    lens.style.display = 'block';
    result.style.display = 'block';
  });

  wrap.addEventListener('mouseleave', function () {
    lens.style.display = 'none';
    result.style.display = 'none';
  });

  wrap.addEventListener('mousemove', function (e) {
    var rect = wrap.getBoundingClientRect();
    var lw = lens.offsetWidth / 2;
    var lh = lens.offsetHeight / 2;

    var x = e.clientX - rect.left - lw;
    var y = e.clientY - rect.top - lh;

    x = Math.max(0, Math.min(x, wrap.offsetWidth - lens.offsetWidth));
    y = Math.max(0, Math.min(y, wrap.offsetHeight - lens.offsetHeight));

    lens.style.left = x + 'px';
    lens.style.top = y + 'px';

    var bgX = -(x * zoomLevel) + 'px';
    var bgY = -(y * zoomLevel) + 'px';
    var bgW = (wrap.offsetWidth * zoomLevel) + 'px';
    var bgH = (wrap.offsetHeight * zoomLevel) + 'px';

    result.style.backgroundImage = 'url("' + img.src + '")';
    result.style.backgroundSize = bgW + ' ' + bgH;
    result.style.backgroundPosition = bgX + ' ' + bgY;
  });
}


// ================================================
// STICKY BAR
// ================================================
function setupStickyBar() {
  var bar = document.getElementById('pdStickyBar');
  var mainBtn = document.getElementById('pdAtcBtn');
  if (!bar || !mainBtn) return;

  window.addEventListener('scroll', function () {
    var btnRect = mainBtn.getBoundingClientRect();
    if (btnRect.bottom < 0) {
      bar.classList.add('visible');
    } else {
      bar.classList.remove('visible');
    }
  });
}

function updateStickyPrice(basePrice, discount) {
  var el = document.getElementById('pdStickyPrice');
  if (!el) return;
  var final = discount ? Math.round(basePrice * (1 - discount / 100)) : basePrice;
  el.textContent = 'KES ' + Number(final).toLocaleString();
}


// ================================================
// FLASH SALE COUNTDOWN
// ================================================
function setupCountdown(p) {
  if (!p.flash || !p.flashEnd) return;
  var end = p.flashEnd;

  function tick() {
    var now = Date.now();
    var diff = end - now;
    if (diff <= 0) {
      clearInterval(PD.countdownTimer);
      document.getElementById('pdFlashBar').style.display = 'none';
      return;
    }
    var hr = Math.floor(diff / 3600000);
    var min = Math.floor((diff % 3600000) / 60000);
    var sec = Math.floor((diff % 60000) / 1000);
    document.getElementById('cdHr').textContent = String(hr).padStart(2, '0');
    document.getElementById('cdMin').textContent = String(min).padStart(2, '0');
    document.getElementById('cdSec').textContent = String(sec).padStart(2, '0');
  }

  tick();
  PD.countdownTimer = setInterval(tick, 1000);
}


// ================================================
// RELATED PRODUCTS
// ================================================
function loadRelatedProducts(p) {
  var grid = document.getElementById('pdRelatedGrid');
  if (!grid) return;

  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var related = products.filter(function (x) {
    return (x.active === true || x.active === undefined || x.active === null) && x.stock > 0 && String(x.id) !== String(p.id) &&
      (x.category === p.category || x.brand === p.brand);
  }).slice(0, 6);

  if (related.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:20px;color:#999">No related products found</div>';
    return;
  }

  var wlIds = (JSON.parse(localStorage.getItem('mfsWishlist')) || []).map(String);

  grid.innerHTML = related.map(function (item) {
    var final = item.discount ? Math.round(item.price * (1 - item.discount / 100)) : item.price;
    var inWl = wlIds.includes(String(item.id));
    return '<div class="product-card" onclick="window.location.href=\'03product.html?id=' + item.id + '\'">' +
      (item.discount ? '<span class="p-disc-badge">-' + item.discount + '%</span>' : '') +
      '<div class="p-img-wrap"><img src="' + sanitize(item.image || '') + '" onerror="this.src=\'assets/03images/placeholder.svg\'" alt="' + sanitize(item.name) + '"></div>' +
      '<div class="p-card-body">' +
      (item.brand ? '<div class="p-brand">' + sanitize(item.brand) + '</div>' : '') +
      '<div class="p-name">' + sanitize(item.name) + '</div>' +
      '<div class="p-price-row"><span class="p-price">KES ' + Number(final).toLocaleString() + '</span>' +
      (item.discount ? '<span class="p-old">KES ' + Number(item.price).toLocaleString() + '</span>' : '') + '</div>' +
      '<div class="p-stars">' + renderStars(item.rating || 0) + '</div>' +
      '</div>' +
      '<div class="p-card-footer">' +
      '<button class="p-wish' + (inWl ? ' wished' : '') + '" onclick="event.stopPropagation();relatedToggleWishlist(\'' + item.id + '\',this)" title="Wishlist"><i class="fa fa-heart"></i></button>' +
      '<button class="p-cart-btn" onclick="event.stopPropagation();relatedAddToCart(\'' + item.id + '\')"><i class="fa fa-cart-plus"></i> Add</button>' +
      '</div></div>';
  }).join('');
}

function relatedToggleWishlist(id, btn) {
  var wl = JSON.parse(localStorage.getItem('mfsWishlist')) || [];
  var idx = wl.findIndex(function (x) { return String(x) === String(id); });
  if (idx === -1) { wl.unshift(id); btn.classList.add('wished'); showToast('❤️ Added to wishlist'); }
  else { wl.splice(idx, 1); btn.classList.remove('wished'); showToast('Removed from wishlist'); }
  localStorage.setItem('mfsWishlist', JSON.stringify(wl));
}

function relatedAddToCart(id) {
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var p = products.find(function (x) { return String(x.id) === String(id); });
  if (!p || p.stock <= 0) { showToast('⚠️ Out of stock'); return; }
  var cart = JSON.parse(localStorage.getItem('mfsCart')) || [];
  var existing = cart.find(function (c) { return c.cartId === id || c.id === id; });
  if (existing) {
    if (existing.quantity < p.stock) existing.quantity++;
    else { showToast('⚠️ Max stock reached'); return; }
  } else {
    cart.push({ cartId: id, id: p.id, name: p.name, brand: p.brand || '', image: p.image, price: p.price, discount: p.discount || 0, quantity: 1, stock: p.stock, sku: p.sku || '', unit: p.unit || 'piece' });
  }
  saveCart(cart);
  updateCartCount();
  showToast('✅ Added to cart!');
}


// ================================================
// REVIEWS
// ================================================
function loadReviews(p) {
  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var fresh = products.find(function (x) { return String(x.id) === String(p.id); });
  var reviews = (fresh && fresh.userReviews) ? fresh.userReviews : [];

  PD.product.userReviews = reviews;

  var list = document.getElementById('pdReviewsList');
  var empty = document.getElementById('pdReviewsEmpty');

  renderRatingRow(PD.product);
  renderRatingBars(reviews);

  if (reviews.length === 0) {
    if (list) list.innerHTML = '';
    if (empty) empty.style.display = 'flex';
    return;
  }

  if (empty) empty.style.display = 'none';

  list.innerHTML = reviews.slice().reverse().map(function (r) {
    var stars = '';
    for (var i = 1; i <= 5; i++) stars += '<i class="fa fa-star' + (i <= r.rating ? '' : '-o') + '"></i>';
    return '<div class="pd-review-item">' +
      '<div class="pd-review-top">' +
      '<div class="pd-reviewer-avatar">' + (r.name ? r.name[0].toUpperCase() : '?') + '</div>' +
      '<div class="pd-reviewer-info">' +
      '<strong>' + sanitize(r.name || 'Anonymous') + '</strong>' +
      '<span class="pd-review-date">' + sanitize(r.date || '') + '</span>' +
      '</div>' +
      '<div class="pd-review-stars">' + stars + '</div>' +
      '</div>' +
      '<div class="pd-review-body">' + sanitize(r.text || '') + '</div>' +
      '</div>';
  }).join('');
}

function renderRatingBars(reviews) {
  var barsEl = document.getElementById('pdRatingBars');
  if (!barsEl || reviews.length === 0) return;
  var html = '';
  for (var star = 5; star >= 1; star--) {
    var count = reviews.filter(function (r) { return r.rating === star; }).length;
    var pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
    html += '<div class="pd-rating-bar-row">' +
      '<span class="pd-rb-label">' + star + ' <i class="fa fa-star"></i></span>' +
      '<div class="pd-rb-track"><div class="pd-rb-fill" style="width:' + pct + '%"></div></div>' +
      '<span class="pd-rb-pct">' + pct + '%</span>' +
      '</div>';
  }
  barsEl.innerHTML = html;
}


// ================================================
// STAR PICKER (review form)
// ================================================
function setupStarPicker() {
  var stars = document.querySelectorAll('.pd-star-pick');
  stars.forEach(function (star) {
    star.addEventListener('mouseenter', function () {
      var val = parseInt(this.dataset.val);
      stars.forEach(function (s, i) { s.classList.toggle('hovered', i < val); });
    });
    star.addEventListener('mouseleave', function () {
      stars.forEach(function (s) { s.classList.remove('hovered'); });
      highlightSelected();
    });
    star.addEventListener('click', function () {
      PD.reviewRating = parseInt(this.dataset.val);
      document.getElementById('rvRating').value = PD.reviewRating;
      highlightSelected();
    });
  });
}

function highlightSelected() {
  var stars = document.querySelectorAll('.pd-star-pick');
  stars.forEach(function (s, i) { s.classList.toggle('selected', i < PD.reviewRating); });
}

function submitReview() {
  var name = (document.getElementById('rvName').value || '').trim();
  var rating = parseInt(document.getElementById('rvRating').value) || 0;
  var text = (document.getElementById('rvText').value || '').trim();

  if (!name) { showToast('⚠️ Enter your name'); return; }
  if (!rating) { showToast('⚠️ Please select a star rating'); return; }
  if (!text || text.length < 10) { showToast('⚠️ Please write a review (min 10 characters)'); return; }

  var products = JSON.parse(localStorage.getItem('mfsProducts') || localStorage.getItem('products') || '[]');
  var idx = products.findIndex(function (x) { return String(x.id) === String(PD.product.id); });
  if (idx === -1) return;

  if (!products[idx].userReviews) products[idx].userReviews = [];
  products[idx].userReviews.push({
    name: formatFullName(name),
    rating: rating,
    text: text,
    date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  });

  localStorage.setItem('mfsProducts', JSON.stringify(products));
  localStorage.setItem('products', JSON.stringify(products));

  document.getElementById('rvName').value = '';
  document.getElementById('rvText').value = '';
  PD.reviewRating = 0;
  document.getElementById('rvRating').value = 0;
  highlightSelected();

  PD.product = products[idx];
  loadReviews(products[idx]);
  showToast('Thank you for your review');
}


// ================================================
// SHARE
// ================================================
function shareProduct(method) {
  var p = PD.product;
  var url = window.location.href;
  var text = p.name + ' — KES ' + getActivePrice().toLocaleString() + ' at MFS Hardware Muriru';

  if (method === 'whatsapp') {
    window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank');
  } else if (method === 'facebook') {
    window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url), '_blank');
  } else if (method === 'copy') {
    navigator.clipboard.writeText(url).then(function () {
      showToast('✅ Link copied to clipboard!');
    }).catch(function () {
      showToast('Copy: ' + url);
    });
  }
}


// ================================================
// SANITIZE (safety — also in core.js new version)
// ================================================
function sanitize(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}