const heartIcon = '<svg class="heart-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5 2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
const iconPaths = {
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  'shopping-bag': '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>'
};
const icon = (name, className = '') => `<svg class="ui-icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || ''}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
};

const storedCart = store.get('sweet-parade-cart', []);
const storedWishlist = store.get('sweet-parade-wishlist', []);
let cart = Array.isArray(storedCart) ? storedCart.filter(item => item && productById(item.productId) && SIZES[item.size] && Number.isFinite(Number(item.qty)) && Number(item.qty) > 0).map(item => ({ ...item, qty: Math.min(99, Math.floor(Number(item.qty))) })) : [];
let wishlist = Array.isArray(storedWishlist) ? storedWishlist.map(Number).filter(id => productById(id)) : [];
let refreshBag = null;
let refreshCheckout = null;
let toastTimer;

function toast(message, link) {
  const element = $('#toast');
  if (!element) return;
  element.replaceChildren();
  element.append(document.createTextNode(message));
  if (link) {
    const anchor = document.createElement('a');
    anchor.href = link;
    anchor.textContent = 'View your bag →';
    element.append(anchor);
  }
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 3500);
}

function cartCount() {
  return cart.reduce((count, item) => count + item.qty, 0);
}

function itemUnitPrice(item) {
  const product = productById(item.productId);
  const size = SIZES[item.size];
  const gift = giftById(item.giftId);
  if (!product || !size) return 0;
  return product.price * size.multiplier + (gift ? gift.price : 0);
}

function itemTotal(item) {
  return itemUnitPrice(item) * item.qty;
}

function calculateTotals(items = cart) {
  const subtotal = items.reduce((sum, item) => sum + itemTotal(item), 0);
  const discount = store.get('sweet-parade-promo', false) ? subtotal * 0.1 : 0;
  const shipping = subtotal >= FREE_SHIPPING_AT ? 0 : SHIPPING;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

function itemKey(productId, size, giftId, message) {
  return `${productId}-${size}-${giftId || 'plain'}-${message || ''}`;
}

function saveCart() {
  store.set('sweet-parade-cart', cart);
  updateBagCount();
  if (refreshBag) refreshBag();
  if (refreshCheckout) refreshCheckout();
}

function updateBagCount() {
  $$('.bag-count').forEach(element => { element.textContent = cartCount(); });
}

function addToCart(productId, size = 1, qty = 1, giftId = null, message = '') {
  const product = productById(productId);
  if (!product || !SIZES[size]) return;
  const cleanMessage = String(message || '').slice(0, 150);
  const key = itemKey(product.id, size, giftId, cleanMessage);
  const existing = cart.find(item => item.key === key);
  if (existing) {
    existing.qty = Math.min(99, existing.qty + qty);
  } else {
    cart.push({ key, productId: product.id, size: Number(size), qty: Math.max(1, Math.min(99, Number(qty))), giftId, message: cleanMessage });
  }
  saveCart();
  toast(`${product.name} added to your bag.`, 'cart.html');
}

function setWish(id, button) {
  const numericId = Number(id);
  const saved = wishlist.includes(numericId);
  wishlist = saved ? wishlist.filter(item => item !== numericId) : [...wishlist, numericId];
  store.set('sweet-parade-wishlist', wishlist);
  $$(`[data-wish="${numericId}"]`).forEach(element => {
    element.classList.toggle('active', !saved);
    element.setAttribute('aria-pressed', String(!saved));
    if (element.classList.contains('wish-btn')) {
      element.setAttribute('aria-label', `${saved ? 'Save' : 'Remove'} ${productById(numericId).name} ${saved ? 'to' : 'from'} favourites`);
    }
  });
  toast(saved ? 'Removed from your favourites.' : 'Saved to your favourites.');
}

function headerHTML() {
  const page = document.body.dataset.page;
  const shopActive = page === 'catalog' || page === 'product';
  return `<div class="announcement"><span>Free delivery over $60</span><span>Sweetness, delivered</span></div>
    <header class="site-header">
      <div class="header-main">
        <button class="tool-btn menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>
        <a class="brand" href="index.html" aria-label="Sweet Parade home"><img src="assets/brand/logo-wordmark.png" alt="Sweet Parade"></a>
        <nav class="main-nav" id="main-nav" aria-label="Main navigation">
          <a href="catalog.html" class="${shopActive ? 'active' : ''}">Shop Candy</a>
          <a href="catalog.html#gift-collection">Gift Boxes</a>
          <a href="index.html#store-gallery">Our Store</a>
          <a href="cart.html">Shopping Bag</a>
        </nav>
        <div class="header-tools">
          <button class="tool-btn" id="search-toggle" aria-label="Open search" aria-expanded="false">${icon('search')}</button>
          <a class="icon-link account-link" href="index.html#newsletter" aria-label="Join the Sweet Club">${icon('user')}</a>
          <a class="icon-link" href="cart.html" aria-label="Shopping bag">${icon('shopping-bag')}<span>Bag</span><span class="bag-count">0</span></a>
        </div>
      </div>
      <form class="header-search" id="header-search">
        <input type="search" name="q" placeholder="Search for your favourite sweet…" aria-label="Search sweets">
        <button type="submit">Search ${icon('arrow-right')}</button>
      </form>
      <div class="scallop-nav" aria-hidden="true"></div>
    </header>`;
}

function footerHTML() {
  return `<footer class="site-footer">
    <div class="footer-top">
      <div class="footer-brand">
        <a href="index.html"><img src="assets/brand/logo-wordmark.png" alt="Sweet Parade"></a>
        <p>A little old-school charm, a lot of sweet joy. Hand-picked candies and beautiful gifts from our Parisian boutique.</p>
      </div>
      <div class="footer-col">
        <h4>Sweet things</h4>
        <a href="catalog.html">Shop all candy</a>
        <a href="catalog.html?category=Gummies">Gummies</a>
        <a href="catalog.html?category=Chocolate">Chocolate</a>
        <a href="catalog.html#gift-collection">Gift boxes</a>
      </div>
      <div class="footer-col">
        <h4>Come say hello</h4>
        <p>18 Rue des Bonbons</p>
        <p>Le Marais, Paris</p>
        <p>Mon–Sat · 10am–7pm</p>
        <p>Sun · 11am–5pm</p>
      </div>
      <div class="footer-col">
        <h4>Little extras</h4>
        <a href="index.html#store-gallery">Our story</a>
        <a href="index.html#newsletter">Sweet Club</a>
        <a href="help.html#delivery">Delivery &amp; returns</a>
        <a href="help.html#privacy">Privacy</a>
        <a href="mailto:hello@sweetparade.example">Get in touch</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 Sweet Parade. Made with sugar &amp; love.</span>
      <div><a href="help.html#delivery">Delivery &amp; returns</a><a href="help.html#privacy">Privacy</a><span>Secure simulated checkout</span></div>
    </div>
  </footer>`;
}

function initChrome() {
  $('#site-header').innerHTML = headerHTML();
  $('#site-footer').innerHTML = footerHTML();
  updateBagCount();

  const toggle = $('#menu-toggle');
  const nav = $('#main-nav');
  const closeMenu = () => {
    nav.classList.remove('open');
    document.body.classList.remove('menu-open');
    toggle.innerHTML = icon('menu');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
  };
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    document.body.classList.toggle('menu-open', open);
    toggle.innerHTML = icon(open ? 'x' : 'menu');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  $$('a', nav).forEach(anchor => anchor.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });

  const search = $('#header-search');
  $('#search-toggle').addEventListener('click', () => {
    const open = search.classList.toggle('open');
    $('#search-toggle').setAttribute('aria-expanded', String(open));
    if (open) $('input', search).focus();
  });
  search.addEventListener('submit', event => {
    event.preventDefault();
    const query = String(new FormData(search).get('q') || '').trim();
    location.href = `catalog.html${query ? `?q=${encodeURIComponent(query)}` : ''}`;
  });
}

function initReveals() {
  if (!('IntersectionObserver' in window)) {
    $$('.reveal').forEach(element => element.classList.add('visible'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  $$('.reveal').forEach(element => observer.observe(element));

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        $$('[data-parallax]').forEach(element => {
          const rect = element.getBoundingClientRect();
          element.style.translate = `0 ${(rect.top - innerHeight / 2) * Number(element.dataset.parallax)}px`;
        });
        ticking = false;
      });
    }, { passive: true });
  }
}

function giftCardsHTML(linkPrefix = 'product.html?id=1') {
  return GIFTS.map(gift => `<a class="gift-card reveal" href="${linkPrefix}${linkPrefix.includes('?') ? '&' : '?'}gift=${gift.id}">
    <img src="${giftImage(gift)}" alt="${gift.name} gift box" loading="lazy">
    <h3>${gift.name}</h3>
    <p>${gift.desc}</p>
    <span class="gift-price">Gift box from ${money(gift.price)}</span>
    <span class="text-link">Make it yours <span>→</span></span>
  </a>`).join('');
}

function initHome() {
  $('#home-gifts').innerHTML = giftCardsHTML();
  const track = $('#picks-track');
  const previous = $('#picks-prev');
  const next = $('#picks-next');
  const step = () => {
    const card = $('.flavour-card', track);
    return card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.55;
  };
  const updateArrows = () => {
    previous.disabled = track.scrollLeft <= 4;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  };
  previous.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
  track.addEventListener('scroll', updateArrows, { passive: true });
  addEventListener('resize', updateArrows);
  updateArrows();

  $('#newsletter-form').addEventListener('submit', event => {
    event.preventDefault();
    $('#newsletter-note').textContent = 'Welcome to the Sweet Club! Your treat code is HELLOSWEET.';
    event.target.reset();
  });
}

function initCatalogue() {
  const params = new URLSearchParams(location.search);
  const categories = ['All Sweets', 'Gummies', 'Sours', 'Chocolate', 'Hard Candy', 'Marshmallows'];
  let category = categories.includes(params.get('category')) ? params.get('category') : 'All Sweets';
  let query = params.get('q') || '';
  const initialFlavour = params.get('flavour');
  let flavours = initialFlavour ? [initialFlavour] : [];
  let prices = [];
  let diets = [];
  let sort = 'featured';

  const grid = $('#product-grid');
  const search = $('#catalog-search');
  const sortSelect = $('#sort-select');
  search.value = query;

  const matchesPrice = (product, range) => {
    if (range === 'under') return product.price < 10;
    if (range === '10-20') return product.price >= 10 && product.price <= 20;
    if (range === '20-30') return product.price > 20 && product.price <= 30;
    if (range === '30') return product.price > 30;
    return true;
  };

  const syncControls = () => {
    $$('.category-pills .pill').forEach(button => button.classList.toggle('active', button.textContent.trim() === category));
    $$('[data-flavour]').forEach(input => { input.checked = flavours.includes(input.dataset.flavour); });
  };

  const render = () => {
    let list = SWEETS.filter(product =>
      (category === 'All Sweets' || product.category === category) &&
      (!flavours.length || flavours.includes(product.flavour)) &&
      product.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (!prices.length || prices.some(range => matchesPrice(product, range))) &&
      (!diets.length || diets.some(diet => product.diet.includes(diet)))
    );
    if (sort === 'low') list.sort((a, b) => a.price - b.price);
    if (sort === 'high') list.sort((a, b) => b.price - a.price);
    if (sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'featured') list.sort((a, b) => Number(b.tag === 'Bestseller') - Number(a.tag === 'Bestseller'));

    $('#result-count').textContent = `${list.length} ${list.length === 1 ? 'SWEET' : 'SWEETS'}`;
    grid.innerHTML = list.length ? list.map(product => `<article class="product-card" style="--card-tone:${product.tone}">
      <button class="wish-btn ${wishlist.includes(product.id) ? 'active' : ''}" data-wish="${product.id}" aria-label="${wishlist.includes(product.id) ? 'Remove' : 'Save'} ${product.name} ${wishlist.includes(product.id) ? 'from' : 'to'} favourites" aria-pressed="${wishlist.includes(product.id)}">${heartIcon}</button>
      ${product.tag ? `<span class="product-tag">${product.tag}</span>` : ''}
      <a class="product-image" href="product.html?id=${product.id}" aria-label="View ${product.name}"><img src="${productImage(product)}" alt="${product.name} candy jar" loading="lazy"></a>
      <div class="product-info">
        <a href="product.html?id=${product.id}"><h3>${product.name}</h3></a>
        <p class="price">${money(product.price)}</p>
        <div class="product-actions">
          <button class="add-btn" data-quick="${product.id}">Add to Bag</button>
          <a class="customize-btn" href="product.html?id=${product.id}">Customize</a>
        </div>
      </div>
    </article>`).join('') : `<div class="no-results"><h3>No sweets found.</h3><p>Try another flavour or clear your filters.</p><button class="btn btn-outline" id="clear-filters">Clear filters</button></div>`;

    $('#clear-filters')?.addEventListener('click', () => {
      category = 'All Sweets';
      flavours = [];
      prices = [];
      diets = [];
      query = '';
      search.value = '';
      $$('input[type="checkbox"]').forEach(input => { input.checked = false; });
      syncControls();
      render();
    });
  };

  $$('.category-pills .pill').forEach(button => {
    button.addEventListener('click', () => {
      category = button.textContent.trim();
      syncControls();
      render();
    });
  });
  $$('.price-filter').forEach(input => input.addEventListener('change', () => {
    prices = $$('.price-filter:checked').map(element => element.value);
    render();
  }));
  $$('.diet-filter').forEach(input => input.addEventListener('change', () => {
    diets = $$('.diet-filter:checked').map(element => element.value);
    render();
  }));
  $$('[data-flavour]').forEach(input => input.addEventListener('change', () => {
    flavours = $$('[data-flavour]:checked').map(element => element.dataset.flavour);
    render();
  }));
  search.addEventListener('input', () => { query = search.value; render(); });
  sortSelect.addEventListener('change', () => { sort = sortSelect.value; render(); });
  grid.addEventListener('click', event => {
    const wish = event.target.closest('[data-wish]');
    if (wish) return setWish(wish.dataset.wish, wish);
    const quick = event.target.closest('[data-quick]');
    if (quick) addToCart(quick.dataset.quick);
  });

  $('#catalog-gifts').innerHTML = giftCardsHTML();
  syncControls();
  render();
}

function initProduct() {
  const params = new URLSearchParams(location.search);
  const product = productById(params.get('id')) || SWEETS[0];
  document.title = `${product.name} — Make it yours | Sweet Parade`;
  $('#breadcrumb-product').textContent = product.name;

  $('#product-content').innerHTML = `<section class="product-intro">
    <div><p class="eyebrow">Personalise a sweet gift, from candy to keepsake box</p><h1>Make it <em>yours.</em></h1></div>
    <p>A little treat for you, or a thoughtful gift for someone lovely.<br>Choose your favourite jar, then dress it up.</p>
  </section>
  <section class="product-workspace">
    <div class="product-gallery">
      <div class="product-main-image">
        <img class="hero-doodle-two" src="assets/doodles/cherries.png" alt="">
        <img id="main-product-image" src="${productImage(product)}" alt="${product.name} candy jar">
        <span class="product-main-label">Hand-picked · Beautifully packed</span>
      </div>
    </div>
    <div class="product-details">
      <p class="eyebrow">${product.category} · ${product.flavour}</p>
      <h2>${product.name}</h2>
      <p class="product-desc">${product.desc}</p>
      <div class="product-price" id="product-price">${money(product.price)}</div>
      <div class="option-heading">Choose your size <span>Hand-packed just for you</span></div>
      <div class="size-options">${SIZES.map((size, index) => `<button class="size-option ${index === 1 ? 'active' : ''}" data-size="${index}" aria-pressed="${index === 1}">${size.name}<small>${size.oz} oz · ${money(product.price * size.multiplier)}</small></button>`).join('')}</div>
      <div class="option-heading">Quantity</div>
      <div class="quantity-row">
        <div class="quantity-stepper"><button data-qty="-1" aria-label="Decrease quantity">${icon('minus')}</button><span id="product-qty">1</span><button data-qty="1" aria-label="Increase quantity">${icon('plus')}</button></div>
        <span class="stock-note">In stock &amp; ready to parade</span>
      </div>
      <div class="add-cart-row"><button class="btn btn-primary" id="add-to-bag">Add to Bag <span>→</span></button><button class="wish-detail ${wishlist.includes(product.id) ? 'active' : ''}" data-wish="${product.id}" aria-label="Save to favourites" aria-pressed="${wishlist.includes(product.id)}">${heartIcon}</button></div>
      <div class="delivery-note">${icon('truck')}<span>Dispatches in 1–2 business days. Arrives in 3–5 business days.</span></div>
      <div class="product-extra" id="delivery">
        <details open><summary>The sweet details</summary><p>${product.notes}. Packed in a sealed, pantry-friendly jar to keep every bite fresh.</p></details>
        <details><summary>Ingredients &amp; dietary information</summary><p>Made in a facility that handles sugar, glucose syrup, fruit flavours and natural colours. ${product.diet.join(' · ')}. Please refer to the product label for full allergen information.</p></details>
        <details><summary>Delivery &amp; returns</summary><p>Standard delivery is ${money(SHIPPING)}, or free on orders over ${money(FREE_SHIPPING_AT)}. If your sweets arrive less than lovely, contact us within 14 days.</p></details>
      </div>
    </div>
    <aside class="gift-customizer gift-panel" id="gift-customizer">
      <div class="customizer-head"><div><p class="eyebrow">A gift that feels extra special</p><h2>Choose your gift box.</h2></div><span class="gift-count" id="gift-count">1 / 6</span></div>
      <div class="gift-picker">
        <button class="gift-arrow" id="gift-prev" aria-label="Previous gift boxes">${icon('arrow-left')}</button>
        <div class="gift-viewport per-3"><div class="gift-slider" id="gift-slider">${GIFTS.map((gift, index) => `<button class="gift-option ${index === 0 ? 'selected' : ''}" data-gift="${gift.id}" aria-pressed="${index === 0}"><img src="${giftImage(gift)}" alt="${gift.name}"><h3>${gift.name}</h3><p>+ ${money(gift.price)}</p></button>`).join('')}</div></div>
        <button class="gift-arrow" id="gift-next" aria-label="Next gift boxes">${icon('arrow-right')}</button>
      </div>
      <div class="gift-message-row">
        <div class="gift-message"><label for="gift-message">Add a gift message (optional)</label><textarea id="gift-message" maxlength="150" placeholder="Write something sweet…"></textarea><div class="char-count"><span id="char-count">0</span> / 150</div></div>
        <div class="gift-message"><label>How would you like it packed?</label><div class="packaging-choice"><button class="active" data-pack="gift" aria-pressed="true">Gift box packaging<br><small id="pack-price">+ $6.00</small></button><button data-pack="plain" aria-pressed="false">Simple jar packaging<br><small>Included</small></button></div></div>
      </div>
      <div class="order-summary">
        <h3>Your sweet little order</h3>
        <div class="summary-line"><span id="summary-product">${product.name} — Medium (12 oz) × 1</span><span id="summary-candy">${money(product.price)}</span></div>
        <div class="summary-line"><span id="summary-gift">Gift box: Pink Parade</span><span id="summary-box">$6.00</span></div>
        <div class="summary-line"><span>Shipping (standard, 3–5 business days)</span><span id="summary-shipping">${money(SHIPPING)}</span></div>
        <div class="summary-line total"><span>Total</span><span id="summary-total">${money(product.price + 6 + SHIPPING)}</span></div>
        <button class="btn btn-primary" id="summary-add">Add to Bag <span>→</span></button>
      </div>
    </aside>
  </section>`;

  const requestedGift = GIFTS.findIndex(gift => gift.id === params.get('gift'));
  let sizeIndex = 1;
  let qty = 1;
  let giftIndex = requestedGift >= 0 ? requestedGift : 0;
  let giftOffset = 0;
  let packaging = 'gift';
  const slider = $('#gift-slider');
  const viewport = $('.gift-viewport');
  const message = $('#gift-message');

  const perView = () => viewport.clientWidth < 270 ? 1 : viewport.clientWidth < 440 ? 2 : 3;
  const maxOffset = () => Math.max(0, GIFTS.length - perView());

  const updateSlider = () => {
    const per = perView();
    viewport.classList.remove('per-1', 'per-2', 'per-3');
    viewport.classList.add(`per-${per}`);
    giftOffset = Math.max(0, Math.min(giftOffset, maxOffset()));
    const step = viewport.clientWidth / per + 14;
    slider.style.transform = `translateX(${-giftOffset * step}px)`;
    $$('.gift-option', slider).forEach((button, index) => {
      const selected = packaging === 'gift' && index === giftIndex;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    $('#gift-prev').disabled = giftOffset <= 0;
    $('#gift-next').disabled = giftOffset >= maxOffset();
  };

  const update = () => {
    const size = SIZES[sizeIndex];
    const gift = packaging === 'gift' ? GIFTS[giftIndex] : null;
    const candyUnit = product.price * size.multiplier;
    const candyTotal = candyUnit * qty;
    const boxTotal = gift ? gift.price * qty : 0;
    const subtotal = candyTotal + boxTotal;
    const shipping = subtotal >= FREE_SHIPPING_AT ? 0 : SHIPPING;

    $('#product-price').textContent = money(candyUnit);
    $('#product-qty').textContent = qty;
    $$('.size-option').forEach((button, index) => {
      button.classList.toggle('active', index === sizeIndex);
      button.setAttribute('aria-pressed', String(index === sizeIndex));
    });
    $('#summary-product').textContent = `${product.name} — ${size.name} (${size.oz} oz) × ${qty}`;
    $('#summary-candy').textContent = money(candyTotal);
    $('#summary-gift').textContent = gift ? `Gift box: ${gift.name}` : 'Simple jar packaging';
    $('#summary-box').textContent = gift ? money(boxTotal) : 'Included';
    $('#summary-shipping').textContent = shipping ? money(shipping) : 'On us';
    $('#summary-total').textContent = money(subtotal + shipping);
    $('#pack-price').textContent = gift ? `+ ${money(gift.price)}` : 'Choose a box';
    $('#gift-count').textContent = gift ? `${giftIndex + 1} / ${GIFTS.length}` : 'Simple packaging';
    message.disabled = packaging === 'plain';
    message.placeholder = packaging === 'plain' ? 'Choose a gift box to add a message' : 'Write something sweet…';
    $('#gift-customizer').classList.toggle('plain-packaging', packaging === 'plain');
    $$('.packaging-choice button').forEach(button => {
      const active = button.dataset.pack === packaging;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    updateSlider();
  };

  const ensureGiftVisible = index => {
    const per = perView();
    if (index < giftOffset) giftOffset = index;
    if (index >= giftOffset + per) giftOffset = index - per + 1;
    giftOffset = Math.max(0, Math.min(giftOffset, maxOffset()));
  };

  $$('.size-option').forEach(button => button.addEventListener('click', () => { sizeIndex = Number(button.dataset.size); update(); }));
  $$('[data-qty]').forEach(button => button.addEventListener('click', () => { qty = Math.max(1, Math.min(99, qty + Number(button.dataset.qty))); update(); }));
  $$('.gift-option').forEach((button, index) => button.addEventListener('click', () => {
    giftIndex = index;
    packaging = 'gift';
    ensureGiftVisible(index);
    update();
  }));
  $('#gift-prev').addEventListener('click', () => { giftOffset = Math.max(0, giftOffset - 1); updateSlider(); });
  $('#gift-next').addEventListener('click', () => { giftOffset = Math.min(maxOffset(), giftOffset + 1); updateSlider(); });
  $$('.packaging-choice button').forEach(button => button.addEventListener('click', () => { packaging = button.dataset.pack; update(); }));
  message.addEventListener('input', () => { $('#char-count').textContent = message.value.length; });

  let touchStart = 0;
  slider.addEventListener('touchstart', event => { touchStart = event.touches[0].clientX; }, { passive: true });
  slider.addEventListener('touchend', event => {
    const distance = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(distance) > 40) {
      giftOffset = Math.max(0, Math.min(maxOffset(), giftOffset + (distance < 0 ? 1 : -1)));
      updateSlider();
    }
  }, { passive: true });

  const addConfiguredItem = () => addToCart(product.id, sizeIndex, qty, packaging === 'gift' ? GIFTS[giftIndex].id : null, message.value.trim());
  $('#add-to-bag').addEventListener('click', addConfiguredItem);
  $('#summary-add').addEventListener('click', addConfiguredItem);
  $$('[data-wish]').forEach(button => button.addEventListener('click', () => setWish(product.id, button)));
  addEventListener('resize', updateSlider);
  update();
}

function initBag() {
  const layout = $('#bag-content');
  if (!layout) return;

  const renderEmpty = () => {
    refreshBag = null;
    layout.innerHTML = `<div class="empty-state"><img src="assets/packaging/checkerboard-shopping-bag.png" alt="Sweet Parade shopping bag"><h2>Your bag is feeling a little empty.</h2><p>Let's find you something sweet.</p><a class="btn btn-primary" href="catalog.html">Shop the candy collection <span>→</span></a></div>`;
  };

  if (!cart.length) {
    renderEmpty();
    return;
  }

  layout.innerHTML = `<div class="bag-layout"><div class="bag-list" id="bag-list"></div><aside class="bag-summary"><h2>Order summary</h2><div id="bag-summary-lines"></div><div class="promo-row"><input id="promo-code" aria-label="Promo code" placeholder="Promo code"><button id="apply-promo">Apply</button></div><p id="promo-note" class="promo-note" aria-live="polite"></p><a class="btn btn-primary" href="checkout.html">Continue to checkout <span>→</span></a><a class="continue-link" href="catalog.html">Keep exploring the sweets</a><p class="secure-note">Secure simulated checkout · No real payment taken</p></aside></div>`;

  const renderBag = () => {
    if (!cart.length) {
      renderEmpty();
      return;
    }
    $('#bag-list').innerHTML = cart.map(item => {
      const product = productById(item.productId);
      const size = SIZES[item.size];
      const gift = giftById(item.giftId);
      return `<article class="bag-item" data-key="${esc(item.key)}">
        <a class="bag-item-image" href="product.html?id=${product.id}"><img src="${productImage(product)}" alt="${product.name}"></a>
        <div class="bag-item-body">
          <a href="product.html?id=${product.id}"><h3>${product.name}</h3></a>
          <p class="bag-item-meta">${size.name} (${size.oz} oz) · ${gift ? gift.name : 'Simple jar packaging'}${item.message ? `<br>Gift message: “${esc(item.message)}”` : ''}</p>
          <div class="bag-item-controls"><div class="quantity-stepper"><button data-bag-action="minus" aria-label="Decrease ${product.name} quantity">${icon('minus')}</button><span>${item.qty}</span><button data-bag-action="plus" aria-label="Increase ${product.name} quantity">${icon('plus')}</button></div><button class="remove-link" data-bag-action="remove">Remove</button></div>
          <div class="bag-packaging"><span>Packaging:</span><button data-packaging="plain" class="${!gift ? 'active' : ''}">Simple · Included</button>${GIFTS.map(box => `<button data-packaging="${box.id}" class="${gift?.id === box.id ? 'active' : ''}">${box.name} · ${money(box.price)}</button>`).join('')}</div>
        </div>
        <span class="bag-item-price">${money(itemTotal(item))}</span>
      </article>`;
    }).join('');

    const totals = calculateTotals();
    $('#bag-summary-lines').innerHTML = `<div class="summary-line"><span>Subtotal</span><span>${money(totals.subtotal)}</span></div>${totals.discount ? `<div class="summary-line"><span>Sweet Club saving</span><span>−${money(totals.discount)}</span></div>` : ''}<div class="summary-line"><span>Shipping</span><span>${totals.shipping ? money(totals.shipping) : 'On us'}</span></div><div class="summary-line total"><span>Total</span><span>${money(totals.total)}</span></div>`;
  };

  refreshBag = renderBag;
  renderBag();

  $('#bag-list').addEventListener('click', event => {
    const actionButton = event.target.closest('[data-bag-action]');
    if (actionButton) {
      const row = actionButton.closest('[data-key]');
      const item = cart.find(entry => entry.key === row.dataset.key);
      if (!item) return;
      const action = actionButton.dataset.bagAction;
      if (action === 'remove') {
        cart = cart.filter(entry => entry !== item);
        toast('Sweet removed from your bag.');
      } else {
        item.qty = Math.max(1, Math.min(99, item.qty + (action === 'plus' ? 1 : -1)));
      }
      saveCart();
      return;
    }

    const packagingButton = event.target.closest('[data-packaging]');
    if (packagingButton) {
      const row = packagingButton.closest('[data-key]');
      const item = cart.find(entry => entry.key === row.dataset.key);
      if (!item) return;
      item.giftId = packagingButton.dataset.packaging === 'plain' ? null : packagingButton.dataset.packaging;
      const newKey = itemKey(item.productId, item.size, item.giftId, item.message);
      const duplicate = cart.find(entry => entry !== item && entry.key === newKey);
      if (duplicate) {
        duplicate.qty = Math.min(99, duplicate.qty + item.qty);
        cart = cart.filter(entry => entry !== item);
      } else {
        item.key = newKey;
      }
      saveCart();
    }
  });

  $('#apply-promo').addEventListener('click', () => {
    if ($('#promo-code').value.trim().toUpperCase() === 'SWEET10') {
      store.set('sweet-parade-promo', true);
      $('#promo-note').textContent = 'Sweet! Your 10% saving has been applied.';
      renderBag();
    } else {
      $('#promo-note').textContent = 'That code is not quite right. Try SWEET10.';
    }
  });
}

function initCheckout() {
  if (!cart.length) {
    location.href = 'cart.html';
    return;
  }

  $('#checkout-page').innerHTML = `<div class="checkout-heading"><div><p class="eyebrow">One last little step</p><h1>Send some <em>sweetness.</em></h1></div><div class="checkout-steps"><span>Bag</span><span class="current">Delivery &amp; payment</span><span>Hooray!</span></div></div>
    <div class="checkout-layout">
      <form class="checkout-form" id="checkout-form">
        <h2>Contact</h2>
        <div class="form-grid"><div class="field full"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required></div></div>
        <h2>Delivery address</h2>
        <div class="form-grid">
          <div class="field"><label for="firstName">First name</label><input id="firstName" name="firstName" autocomplete="given-name" required></div>
          <div class="field"><label for="lastName">Last name</label><input id="lastName" name="lastName" autocomplete="family-name" required></div>
          <div class="field full"><label for="address">Street address</label><input id="address" name="address" autocomplete="street-address" required></div>
          <div class="field full"><label for="apartment">Apartment, suite, etc. (optional)</label><input id="apartment" name="apartment" autocomplete="address-line2"></div>
          <div class="field"><label for="city">City</label><input id="city" name="city" autocomplete="address-level2" required></div>
          <div class="field"><label for="postal">Postal code</label><input id="postal" name="postal" autocomplete="postal-code" required></div>
          <div class="field"><label for="country">Country</label><select id="country" name="country" autocomplete="country-name"><option>France</option><option>United Kingdom</option><option>United States</option><option>Germany</option><option>Netherlands</option><option>Canada</option></select></div>
          <div class="field"><label for="phone">Phone (optional)</label><input id="phone" name="phone" type="tel" autocomplete="tel"></div>
        </div>
        <h2>Delivery</h2>
        <label class="shipping-option"><input type="radio" name="shipping" checked><span>Standard delivery · 3–5 business days</span><span id="shipping-option-price">${money(SHIPPING)}</span></label>
        <h2>Payment</h2>
        <div class="payment-box"><strong>Simulated card payment</strong>This is a demo checkout. No card details are needed and no real payment will be taken.<p class="payment-note">Your order will be confirmed instantly for this demonstration.</p></div>
        <button class="btn btn-primary checkout-submit" type="submit" id="place-order">Place order · <span id="checkout-total"></span> <span>→</span></button>
        <p class="terms-note">By placing this order, you agree to our simulated store terms.</p>
      </form>
      <aside class="bag-summary"><h2>Your sweet selection</h2><div class="checkout-items" id="checkout-items"></div><div id="checkout-summary-lines"></div></aside>
    </div>`;

  const renderCheckoutSummary = () => {
    if (!$('#checkout-items')) return;
    $('#checkout-items').innerHTML = cart.map(item => {
      const product = productById(item.productId);
      const gift = giftById(item.giftId);
      return `<div class="checkout-item"><img src="${productImage(product)}" alt=""><div><h3>${product.name} × ${item.qty}</h3><p>${SIZES[item.size].name} · ${gift ? gift.name : 'Simple packaging'}${item.message ? `<br><span class="item-message">“${esc(item.message)}”</span>` : ''}</p></div><span>${money(itemTotal(item))}</span></div>`;
    }).join('');
    const totals = calculateTotals();
    $('#checkout-summary-lines').innerHTML = `<div class="summary-line"><span>Subtotal</span><span>${money(totals.subtotal)}</span></div>${totals.discount ? `<div class="summary-line"><span>Sweet Club saving</span><span>−${money(totals.discount)}</span></div>` : ''}<div class="summary-line"><span>Shipping</span><span>${totals.shipping ? money(totals.shipping) : 'On us'}</span></div><div class="summary-line total"><span>Total</span><span>${money(totals.total)}</span></div>`;
    $('#checkout-total').textContent = money(totals.total);
    $('#shipping-option-price').textContent = totals.shipping ? money(totals.shipping) : 'On us';
  };

  refreshCheckout = renderCheckoutSummary;
  renderCheckoutSummary();

  $('#checkout-form').addEventListener('submit', event => {
    event.preventDefault();
    const button = $('#place-order');
    button.disabled = true;
    button.textContent = 'Wrapping your sweets…';
    const totals = calculateTotals();
    const data = new FormData(event.target);
    const order = {
      number: 'SP-' + Date.now().toString().slice(-7),
      name: `${data.get('firstName')} ${data.get('lastName')}`,
      email: data.get('email'),
      address: `${data.get('address')}${data.get('apartment') ? ', ' + data.get('apartment') : ''}, ${data.get('postal')} ${data.get('city')}, ${data.get('country')}`,
      items: JSON.parse(JSON.stringify(cart)),
      total: totals.total,
      date: new Date().toISOString()
    };
    setTimeout(() => {
      store.set('sweet-parade-last-order', order);
      store.set('sweet-parade-promo', false);
      refreshCheckout = null;
      cart = [];
      saveCart();
      location.href = 'success.html';
    }, 1200);
  });
}

function initSuccess() {
  const order = store.get('sweet-parade-last-order', null);
  if (!order) {
    location.href = 'index.html';
    return;
  }
  $('#success-content').innerHTML = `<div class="success-icon">${icon('check')}</div>
    <p class="eyebrow">Your order is confirmed</p>
    <h1>Hooray! Something<br><em>sweet is on its way.</em></h1>
    <p>Thank you, ${esc(order.name.split(' ')[0])}. Your sweets are being carefully wrapped and will soon be parading to your door.</p>
    <div class="confirmation-card">
      <div class="confirmation-top"><div><p>Order number</p><strong>${esc(order.number)}</strong></div><div><p>Order total</p><strong>${money(order.total)}</strong></div></div>
      <div class="confirmation-items">${order.items.map(item => {
        const product = productById(item.productId);
        const gift = giftById(item.giftId);
        return `<div class="checkout-item"><img src="${productImage(product)}" alt=""><div><h3>${product.name} × ${item.qty}</h3><p>${SIZES[item.size].name} · ${gift ? gift.name : 'Simple packaging'}${item.message ? `<br><span class="item-message">“${esc(item.message)}”</span>` : ''}</p></div><span>${money(itemTotal(item))}</span></div>`;
      }).join('')}</div>
      <div class="confirmation-address"><strong>Delivering to</strong><p>${esc(order.name)}<br>${esc(order.address)}<br>${esc(order.email)}</p><p class="delivery-confirm">Standard delivery · 3–5 business days<br>A confirmation has been prepared for ${esc(order.email)}.</p></div>
    </div>
    <div class="success-actions"><a class="btn btn-primary" href="catalog.html">Keep exploring <span>→</span></a><a class="btn btn-outline" href="index.html">Back to the boutique</a></div>
    <p class="simulated-note">This was a simulated order. No payment was taken.</p>`;
}

document.addEventListener('DOMContentLoaded', () => {
  initChrome();
  const page = document.body.dataset.page;
  ({ home: initHome, catalog: initCatalogue, product: initProduct, bag: initBag, checkout: initCheckout, success: initSuccess })[page]?.();
  initReveals();
});
