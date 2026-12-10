/* ============================================================
   MFS HARDWARE — products-listing.js
   NO imports — plain script, works alongside firebase.js module
   Reads from window.allProducts (set by firebase.js)
   ============================================================ */

var PL = (function () {

  /* ── STATE ─────────────────────────────────────────────── */
  var state = {
    all:        [],   // all products from Firebase
    filtered:   [],   // after filters applied
    page:       1,
    perPage:    12,
    view:       'grid',
    filters: {
      category:  '',
      brands:    [],
      priceMin:  0,
      priceMax:  0,
      rating:    0,
      inStock:   false,
      onSale:    false,
      flash:     false,
      search:    ''
    },
    sort: 'default'
  };

  /* ── BOOT ──────────────────────────────────────────────── */
  function init() {
    // Read URL params first
    var params  = new URLSearchParams(window.location.search);
    var urlCat  = params.get('category') || '';
    var urlSearch = params.get('search') || '';
    if (urlCat)    state.filters.category = urlCat;
    if (urlSearch) state.filters.search   = urlSearch;

    // Update breadcrumb
    var bc = document.getElementById('bcTitle');
    if (bc) bc.textContent = urlCat || urlSearch || 'All Products';
    var pt = document.getElementById('pageTitle');
    if (pt) pt.textContent = (urlCat || urlSearch || 'All Products') + ' — MFS Hardware';

    // Sync search box
    if (urlSearch) {
      var gs = document.getElementById('globalSearch');
      if (gs) gs.value = urlSearch;
    }

    // Wait for Firebase products or fall back to localStorage
    if (window.allProducts && window.allProducts.length) {
      boot(window.allProducts);
    } else {
      // Listen for firebase.js to fire the ready event
      document.addEventListener('mfsProductsReady', function (e) {
        boot(e.detail || []);
      });
      // Fallback: if event never fires (offline), use localStorage after 3s
      setTimeout(function () {
        if (!state.all.length) {
          var local = JSON.parse(
            localStorage.getItem('mfsProducts') ||
            localStorage.getItem('products') ||
            localStorage.getItem('adminProducts') || '[]'
          );
          if (local.length) { boot(local); return; }
          // Last resort: fetch products.json directly
          fetch('data/products.json')
            .then(function(r){ return r.json(); })
            .then(function(p){ boot(p); })
            .catch(function(){ boot([]); });
        }
      }, 3000);
    }
  }

  function boot(products) {
    // Show active products — if active field missing, treat as active
    state.all = products.filter(function (p) { 
      return p.active === true || p.active === undefined || p.active === null;
    });

    // Safety net: if everything got filtered but products exist, show all
    // This handles products saved without the active:true field set
    if (!state.all.length && products.length) {
      console.warn('All products filtered by active flag — showing all as fallback');
      state.all = products;
    }

    buildCategoryList();
    buildBrandList();
    applyFilters();
    updateCartCount();
    console.log('Products loaded on storefront:', state.all.length);
  }

  /* ── CATEGORY SIDEBAR LIST ─────────────────────────────── */
  function buildCategoryList() {
    var el = document.getElementById('plCatList');
    if (!el) return;
    var cats = ['Tools','Paints','Tiles','Cement','Plumbing','Electrical','Roofing','Welding','Safety','Ceiling'];
    var counts = {};
    cats.forEach(function (c) { counts[c] = 0; });
    state.all.forEach(function (p) { if (counts[p.category] !== undefined) counts[p.category]++; });

    var html = '<button class="pl-cat-btn' + (!state.filters.category ? ' active' : '') + '" onclick="PL.setCategory(\'\')">' +
               '<span>All Products</span><span class="pl-cat-count">' + state.all.length + '</span></button>';
    cats.forEach(function (c) {
      if (!counts[c]) return;
      html += '<button class="pl-cat-btn' + (state.filters.category === c ? ' active' : '') + '" onclick="PL.setCategory(\'' + c + '\')">' +
              '<span>' + c + '</span><span class="pl-cat-count">' + counts[c] + '</span></button>';
    });
    el.innerHTML = html;
  }

  /* ── BRAND SIDEBAR LIST ────────────────────────────────── */
  function buildBrandList() {
    var el = document.getElementById('plBrandList');
    if (!el) return;
    var brands = {};
    state.all.forEach(function (p) {
      if (p.brand) brands[p.brand] = (brands[p.brand] || 0) + 1;
    });
    if (!Object.keys(brands).length) { el.innerHTML = '<span style="font-size:12px;color:#aaa">No brands yet</span>'; return; }
    var html = '';
    Object.keys(brands).sort().forEach(function (b) {
      var checked = state.filters.brands.indexOf(b) > -1;
      html += '<label class="pl-check-label">' +
              '<input type="checkbox"' + (checked ? ' checked' : '') + ' onchange="PL.toggleBrand(\'' + b.replace(/'/g,"\\'") + '\')">' +
              '<span>' + b + '</span><span class="pl-brand-count">' + brands[b] + '</span></label>';
    });
    el.innerHTML = html;
  }

  /* ── APPLY FILTERS + SORT ──────────────────────────────── */
  function applyFilters() {
    var f = state.filters;
    var priceMin = parseFloat(document.getElementById('priceMin')?.value) || f.priceMin || 0;
    var priceMax = parseFloat(document.getElementById('priceMax')?.value) || f.priceMax || 0;
    var search   = (document.getElementById('globalSearch')?.value || f.search || '').toLowerCase().trim();
    var sort     = document.getElementById('plSort')?.value || state.sort;
    var inStock  = document.getElementById('fInStock')?.checked || false;
    var onSale   = document.getElementById('fOnSale')?.checked || false;
    var flash    = document.getElementById('fFlash')?.checked || false;

    // Filter
    var results = state.all.filter(function (p) {
      if (f.category && p.category !== f.category) return false;
      if (f.brands.length && (!p.brand || f.brands.indexOf(p.brand) === -1)) return false;
      var price = Number(p.price) || 0;
      if (priceMin && price < priceMin) return false;
      if (priceMax && price > priceMax) return false;
      if (f.rating && (Number(p.rating) || 0) < f.rating) return false;
      if (inStock && (p.stock <= 0 || p.stock === undefined)) return false;
      if (onSale && !p.discount) return false;
      if (flash && !p.flash) return false;
      if (search) {
        var hay = ((p.name||'') + ' ' + (p.brand||'') + ' ' + (p.category||'') + ' ' + (p.description||'') + ' ' + (p.sku||'')).toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      return true;
    });

    // Sort
    results = results.slice();
    if (sort === 'price-asc')  results.sort(function(a,b){ return (a.price||0)-(b.price||0); });
    if (sort === 'price-desc') results.sort(function(a,b){ return (b.price||0)-(a.price||0); });
    if (sort === 'rating')     results.sort(function(a,b){ return (b.rating||0)-(a.rating||0); });
    if (sort === 'discount')   results.sort(function(a,b){ return (b.discount||0)-(a.discount||0); });
    if (sort === 'name')       results.sort(function(a,b){ return (a.name||'').localeCompare(b.name||''); });

    state.filtered = results;
    state.page = 1;
    state.sort = sort;

    renderResultCount();
    renderActiveFilterChips();
    renderProducts();
    renderPagination();
  }

  /* ── RENDER PRODUCTS ────────────────────────────────────── */
  function renderProducts() {
    var grid  = document.getElementById('plGrid');
    var empty = document.getElementById('plEmpty');
    if (!grid) return;

    var start = (state.page - 1) * state.perPage;
    var page  = state.filtered.slice(start, start + state.perPage);

    if (!state.filtered.length) {
      grid.innerHTML = '';
      grid.style.display = 'none';
      if (empty) empty.style.display = 'flex';
      var msg = document.getElementById('plEmptyMsg');
      if (msg) msg.textContent = state.filters.search
        ? 'No products matched "' + state.filters.search + '"'
        : 'Try removing some filters';
      return;
    }

    grid.style.display = '';
    if (empty) empty.style.display = 'none';

    if (state.view === 'list') {
      grid.className = '';
      grid.innerHTML = '<div class="pl-list-view">' + page.map(cardList).join('') + '</div>';
    } else {
      grid.className = 'product-grid';
      grid.innerHTML = page.map(cardGrid).join('');
    }
  }

  /* ── GRID CARD ──────────────────────────────────────────── */
  function cardGrid(p) {
    var price    = Number(p.price) || 0;
    var disc     = Number(p.discount) || 0;
    var oldPrice = disc ? Math.round(price / (1 - disc / 100)) : (Number(p.comparePrice) || 0);
    var imgs     = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    var img      = imgs[0] || 'assets/03images/placeholder.svg';
    var stock    = p.stock !== undefined ? Number(p.stock) : 99;
    var wished   = isWished(p.id);
    var inCart   = cartHas(p.id);

    return '<div class="product-card" onclick="window.location.href=\'03product.html?id=' + p.id + '\'">' +
      '<div class="p-img">' +
        (disc ? '<span class="p-disc">-' + disc + '%</span>' : '') +
        (p.flash ? '<span class="p-flash-dot">⚡</span>' : '') +
        (stock <= 0 ? '<div class="p-oos-overlay">OUT OF STOCK</div>' : '') +
        '<img loading="lazy" src="' + img + '" alt="' + esc(p.name) + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
        '<button class="p-wish' + (wished ? ' active' : '') + '" onclick="event.stopPropagation();PL.toggleWish(\'' + p.id + '\',this)" title="Wishlist">' +
          '<i class="fa' + (wished ? 's' : 'r') + ' fa-heart"></i>' +
        '</button>' +
      '</div>' +
      '<div class="p-body">' +
        (p.brand ? '<span class="p-brand">' + esc(p.brand) + '</span>' : '') +
        '<div class="p-name">' + esc(p.name) + '</div>' +
        '<div class="p-stars"><span class="stars">' + stars(p.rating) + '</span><span class="rev-count">(' + (p.reviews || 0) + ')</span></div>' +
        '<div class="p-price">' +
          '<span class="price-new">KES ' + price.toLocaleString() + '</span>' +
          (oldPrice ? '<span class="price-old">KES ' + oldPrice.toLocaleString() + '</span>' : '') +
        '</div>' +
        (p.variants && p.variants.length ? '<div class="p-variants-tag"><i class="fa fa-layer-group"></i> ' + p.variants.length + ' variants</div>' : '') +
        (stock > 0 && stock <= 5 ? '<div class="p-low-stock">⚠ Only ' + stock + ' left</div>' : '') +
      '</div>' +
      '<div class="p-footer">' +
        '<button class="p-cart-btn' + (stock <= 0 ? '' : '') + '" onclick="event.stopPropagation();PL.addToCart(\'' + p.id + '\',this)"' + (stock <= 0 ? ' disabled' : '') + '>' +
          (inCart ? '<i class="fa fa-check"></i> In Cart' : '<i class="fa fa-cart-plus"></i> Add to Cart') +
        '</button>' +
      '</div>' +
    '</div>';
  }

  /* ── LIST CARD ──────────────────────────────────────────── */
  function cardList(p) {
    var price    = Number(p.price) || 0;
    var disc     = Number(p.discount) || 0;
    var oldPrice = disc ? Math.round(price / (1 - disc / 100)) : (Number(p.comparePrice) || 0);
    var imgs     = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    var img      = imgs[0] || 'assets/03images/placeholder.svg';
    var stock    = p.stock !== undefined ? Number(p.stock) : 99;
    var saving   = oldPrice ? (oldPrice - price) : 0;

    return '<div class="pl-list-card" onclick="window.location.href=\'03product.html?id=' + p.id + '\'">' +
      '<div class="pl-list-img">' +
        (disc ? '<span class="p-disc" style="position:absolute;top:8px;left:8px;z-index:2">-' + disc + '%</span>' : '') +
        '<img loading="lazy" src="' + img + '" alt="' + esc(p.name) + '" onerror="this.src=\'assets/03images/placeholder.svg\'">' +
      '</div>' +
      '<div class="pl-list-body">' +
        (p.brand ? '<span class="p-brand">' + esc(p.brand) + '</span>' : '') +
        '<div class="pl-list-name">' + esc(p.name) + '</div>' +
        '<div class="p-stars" style="margin:4px 0"><span class="stars">' + stars(p.rating) + '</span><span class="rev-count">(' + (p.reviews||0) + ' reviews)</span></div>' +
        (p.shortDesc ? '<div class="pl-list-desc">' + esc(p.shortDesc) + '</div>' : '') +
        (p.sku ? '<div class="pl-list-sku">SKU: <code>' + esc(p.sku) + '</code></div>' : '') +
        '<span class="pl-list-stock ' + (stock <= 0 ? 'out' : 'ok') + '"><i class="fa fa-' + (stock<=0?'times':'check') + '-circle"></i> ' + (stock<=0?'Out of Stock':'In Stock') + '</span>' +
      '</div>' +
      '<div class="pl-list-right">' +
        '<div class="pl-list-price">' +
          '<span class="price-new">KES ' + price.toLocaleString() + '</span>' +
          (oldPrice ? '<span class="price-old">KES ' + oldPrice.toLocaleString() + '</span>' : '') +
          (saving > 0 ? '<span class="pl-list-saving">Save KES ' + saving.toLocaleString() + '</span>' : '') +
        '</div>' +
        '<div class="pl-list-actions">' +
          '<button class="p-cart-btn" onclick="event.stopPropagation();PL.addToCart(\'' + p.id + '\',this)"' + (stock<=0?' disabled':'') + '>' +
            (stock<=0?'Out of Stock':'<i class="fa fa-cart-plus"></i> Add to Cart') +
          '</button>' +
          '<button class="p-wish" onclick="event.stopPropagation();PL.toggleWish(\'' + p.id + '\',this)" style="position:static;width:36px;height:36px;border-radius:8px">' +
            '<i class="' + (isWished(p.id)?'fas':'far') + ' fa-heart"></i>' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ── PAGINATION ─────────────────────────────────────────── */
  function renderPagination() {
    var el = document.getElementById('plPagination');
    if (!el) return;
    var total = Math.ceil(state.filtered.length / state.perPage);
    if (total <= 1) { el.innerHTML = ''; return; }

    var html = '<button class="pl-pg-btn" onclick="PL.goPage(' + (state.page-1) + ')" ' + (state.page===1?'disabled':'') + '><i class="fa fa-chevron-left"></i></button>';
    for (var i = 1; i <= total; i++) {
      if (total > 7 && i > 2 && i < total - 1 && Math.abs(i - state.page) > 1) {
        if (i === 3 || i === total - 2) html += '<span class="pl-pg-dots">…</span>';
        continue;
      }
      html += '<button class="pl-pg-btn' + (i===state.page?' active':'') + '" onclick="PL.goPage(' + i + ')">' + i + '</button>';
    }
    html += '<button class="pl-pg-btn" onclick="PL.goPage(' + (state.page+1) + ')" ' + (state.page===total?'disabled':'') + '><i class="fa fa-chevron-right"></i></button>';
    el.innerHTML = html;
  }

  /* ── RESULT COUNT ───────────────────────────────────────── */
  function renderResultCount() {
    var el = document.getElementById('plResultCount');
    if (!el) return;
    var n   = state.filtered.length;
    var cat = state.filters.category;
    el.innerHTML = '<strong>' + n + '</strong> product' + (n!==1?'s':'') + (cat?' in <strong>'+cat+'</strong>':'') + ' found';
  }

  /* ── ACTIVE FILTER CHIPS ────────────────────────────────── */
  function renderActiveFilterChips() {
    var bar   = document.getElementById('activeFiltersBar');
    var chips = document.getElementById('afChips');
    var count = document.getElementById('plFilterCount');
    if (!chips) return;

    var f    = state.filters;
    var html = '';
    var n    = 0;

    if (f.category) {
      n++;
      html += chip(f.category, "PL.setCategory('')");
    }
    f.brands.forEach(function(b) {
      n++;
      html += chip(b, "PL.toggleBrand('" + b.replace(/'/g,"\\'") + "')");
    });
    var priceMin = parseFloat(document.getElementById('priceMin')?.value) || 0;
    var priceMax = parseFloat(document.getElementById('priceMax')?.value) || 0;
    if (priceMin || priceMax) {
      n++;
      var lbl = (priceMin ? 'KES '+priceMin.toLocaleString() : '0') + ' – ' + (priceMax ? 'KES '+priceMax.toLocaleString() : 'Any');
      html += chip(lbl, "PL.clearPrice()");
    }
    if (f.rating) { n++; html += chip(f.rating+'★ & up', "PL.setRating(0)"); }
    if (document.getElementById('fInStock')?.checked) { n++; html += chip('In Stock', "document.getElementById('fInStock').checked=false;PL.applyFilters()"); }
    if (document.getElementById('fOnSale')?.checked)  { n++; html += chip('On Sale',  "document.getElementById('fOnSale').checked=false;PL.applyFilters()"); }
    if (document.getElementById('fFlash')?.checked)   { n++; html += chip('⚡ Flash', "document.getElementById('fFlash').checked=false;PL.applyFilters()"); }
    if (f.search) { n++; html += chip('Search: ' + f.search, "PL.clearSearch()"); }

    chips.innerHTML = html;
    if (bar) bar.style.display = n ? 'block' : 'none';
    if (count) { count.textContent = n; count.style.display = n ? 'flex' : 'none'; }
  }

  function chip(label, action) {
    return '<span class="pl-af-chip">' + esc(label) + '<i class="fa fa-times" onclick="' + action + '"></i></span>';
  }

  /* ── CART ───────────────────────────────────────────────── */
  function addToCart(id, btn) {
    var p = state.all.find(function(x){ return x.id === id; });
    if (!p) return;
    var cart = JSON.parse(localStorage.getItem('mfsCart') || '[]');
    var existing = cart.find(function(x){ return x.id === id; });
    if (existing) {
      existing.quantity = (existing.quantity || existing.qty || 1) + 1;
      delete existing.qty;
    } else {
      var imgs = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
      cart.push({ id: p.id, name: p.name, brand: p.brand || 'MFS Hardware', price: p.price, image: imgs[0]||'', quantity: 1, stock: p.stock, discount: p.discount||0 });
    }
    if (typeof saveCart === 'function') { saveCart(cart); } else { localStorage.setItem('mfsCart', JSON.stringify(cart)); updateCartCount(); }
    if (btn) { btn.innerHTML = '<i class="fa fa-check"></i> In Cart'; btn.style.background = '#2e7d32'; }
    showToast(p.name + ' added to cart');
  }

  function cartHas(id) {
    var cart = JSON.parse(localStorage.getItem('mfsCart') || '[]');
    return cart.some(function(x){ return x.id === id; });
  }

  /* ── WISHLIST ───────────────────────────────────────────── */
  function toggleWish(id, btn) {
    var p = state.all.find(function(x){ return String(x.id) === String(id); });
    if (!p) return;
    var wl = JSON.parse(localStorage.getItem('mfsWishlist') || '[]').map(function(x){
      return typeof x === 'object' && x !== null ? String(x.id) : String(x);
    });
    var idx = wl.indexOf(String(id));
    if (idx > -1) {
      wl.splice(idx, 1);
      if (btn) { btn.classList.remove('active'); btn.querySelector('i').className = 'far fa-heart'; }
      showToast('Removed from wishlist');
    } else {
      wl.unshift(String(p.id));
      if (btn) { btn.classList.add('active'); btn.querySelector('i').className = 'fas fa-heart'; }
      showToast('Added to wishlist');
    }
    localStorage.setItem('mfsWishlist', JSON.stringify(wl));
  }

  function isWished(id) {
    return JSON.parse(localStorage.getItem('mfsWishlist')||'[]').some(function(x){
      return String(typeof x === 'object' && x !== null ? x.id : x) === String(id);
    });
  }

  /* ── PUBLIC FILTER ACTIONS ──────────────────────────────── */
  function setCategory(cat) {
    state.filters.category = cat;
    buildCategoryList();
    applyFilters();
    var bc = document.getElementById('bcTitle');
    if (bc) bc.textContent = cat || 'All Products';
    closeSidebar();
  }

  function toggleBrand(brand) {
    var idx = state.filters.brands.indexOf(brand);
    if (idx > -1) state.filters.brands.splice(idx, 1);
    else state.filters.brands.push(brand);
    applyFilters();
  }

  function setPriceRange(min, max) {
    var minEl = document.getElementById('priceMin');
    var maxEl = document.getElementById('priceMax');
    if (minEl) minEl.value = min || '';
    if (maxEl) maxEl.value = max || '';
    applyFilters();
  }

  function clearPrice() {
    setPriceRange(0, 0);
  }

  function setRating(n) {
    state.filters.rating = n;
    applyFilters();
  }

  function clearSearch() {
    state.filters.search = '';
    var gs = document.getElementById('globalSearch');
    if (gs) gs.value = '';
    applyFilters();
    var bc = document.getElementById('bcTitle');
    if (bc) bc.textContent = state.filters.category || 'All Products';
  }

  function clearAllFilters() {
    state.filters = { category:'', brands:[], priceMin:0, priceMax:0, rating:0, inStock:false, onSale:false, flash:false, search:'' };
    var ids = ['priceMin','priceMax','fInStock','fOnSale','fFlash'];
    ids.forEach(function(id) {
      var el = document.getElementById(id);
      if (el) { if (el.type === 'checkbox') el.checked = false; else el.value = ''; }
    });
    document.querySelectorAll('input[name="ratingFilter"]').forEach(function(r){ r.checked = r.value==='0'; });
    buildCategoryList();
    applyFilters();
    closeSidebar();
  }

  function setView(v) {
    state.view = v;
    document.getElementById('viewGrid')?.classList.toggle('active', v==='grid');
    document.getElementById('viewList')?.classList.toggle('active', v==='list');
    renderProducts();
  }

  function goPage(n) {
    var total = Math.ceil(state.filtered.length / state.perPage);
    if (n < 1 || n > total) return;
    state.page = n;
    renderProducts();
    renderPagination();
    window.scrollTo({ top: 200, behavior: 'smooth' });
  }

  function openSidebar() {
    document.getElementById('plSidebar')?.classList.add('open');
    document.getElementById('plFilterOverlay')?.classList.add('active');
  }

  function closeSidebar() {
    document.getElementById('plSidebar')?.classList.remove('open');
    document.getElementById('plFilterOverlay')?.classList.remove('active');
  }

  function toggleGroup(titleEl) {
    var body = titleEl.nextElementSibling;
    var icon = titleEl.querySelector('i');
    if (!body) return;
    var hidden = body.style.display === 'none';
    body.style.display = hidden ? '' : 'none';
    if (icon) icon.style.transform = hidden ? '' : 'rotate(-90deg)';
  }

  /* ── SEARCH (called from header) ────────────────────────── */
  window.performSearch = function() {
    var q = (document.getElementById('globalSearch')?.value || '').trim();
    if (q) {
      window.location.href = '02products.html?search=' + encodeURIComponent(q);
    }
  };

  /* ── HELPERS ────────────────────────────────────────────── */
  function stars(r) {
    r = Math.round(Number(r) || 0);
    var s = '';
    for (var i = 1; i <= 5; i++) s += (i <= r ? '★' : '☆');
    return s;
  }
  function esc(s) {
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function showToast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._t); t._t = setTimeout(function(){ t.classList.remove('show'); }, 2800);
  }
  function updateCartCount() {
    var cart = JSON.parse(localStorage.getItem('mfsCart') || '[]');
    var n = cart.reduce(function(sum, x){ return sum + (x.quantity||x.qty||1); }, 0);
    document.querySelectorAll('#cart-count, .cart-badge').forEach(function(el){ el.textContent = n; });
  }
  window.updateCartCount = updateCartCount;

  /* ── START ──────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', init);

  /* ── PUBLIC API ─────────────────────────────────────────── */
  return {
    applyFilters:    applyFilters,
    setCategory:     setCategory,
    toggleBrand:     toggleBrand,
    setPriceRange:   setPriceRange,
    clearPrice:      clearPrice,
    setRating:       setRating,
    clearSearch:     clearSearch,
    clearAllFilters: clearAllFilters,
    setView:         setView,
    goPage:          goPage,
    openSidebar:     openSidebar,
    closeSidebar:    closeSidebar,
    toggleGroup:     toggleGroup,
    addToCart:       addToCart,
    toggleWish:      toggleWish
  };

})();