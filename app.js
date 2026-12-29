/* ==========================================================================
   MAISON AURELIA PAKISTAN — Storefront, Surprise Builder, Decor, Tracking
   & Account Application Logic
   ========================================================================== */

(function () {
  const S = () => window.MA_STORE.getState();
  const fmt = (n) => window.MA_STORE.formatPKR(n);
  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  let currentRoute = "home";
  let shopState = { category: "all", type: "all", sort: "featured", search: "" };
  let activeProductId = null;
  let lastOrder = null;
  let accountTab = "orders";
  let toastTimer = null;

  // Decor tier selections per service id
  const decorTierSelection = {};

  // Build Your Own Surprise Draft
  let builderDraft = {
    occasionId: "birthday",
    themeId: "blush-champagne",
    selectedBF: ["bf-roses-25", "bf-balloons-12"],
    selectedCC: ["cc-cake-2lb"],
    selectedGF: ["gf-perfume"],
    basketId: "bk-wicker",
    surpriseId: "sa-midnight",
    recipientName: "",
    recipientPhone: "",
    city: "Lahore",
    deliveryDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    timeSlot: "Evening (4:00 PM – 8:00 PM)",
    message: "Wishing you a celebration filled with warmth, beauty, and unforgettable joy.",
  };

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3200);
  }

  function syncHeader() {
    const st = S();
    document.getElementById("brandWordmark").textContent = st.settings.brandName;
    document.getElementById("footerBrandName").textContent = st.settings.brandName;
    document.getElementById("brandTagline").textContent = st.settings.brandSubline;
    document.getElementById("announcementBar").innerHTML = `<span>${esc(st.settings.announcement)}</span>`;

    const cartCount = st.cart.reduce((s, i) => s + Number(i.qty), 0);
    document.getElementById("cartBadge").textContent = cartCount;
    document.getElementById("drawerCount").textContent = cartCount;

    const wb = document.getElementById("wishlistBadge");
    if (st.wishlist.length > 0) {
      wb.hidden = false;
      wb.textContent = st.wishlist.length;
    } else {
      wb.hidden = true;
    }

    const fab = document.getElementById("whatsappFab");
    if (fab) {
      fab.href = window.MA_STORE.buildWhatsAppURL(
        "Hello Maison Aurelia Pakistan! I would love help planning a luxury gift or surprise."
      );
      fab.classList.toggle("compact-fab", currentRoute === "builder" || currentRoute === "checkout" || currentRoute === "admin");
    }

    document.querySelectorAll(".main-nav .nav-link").forEach((b) => {
      b.classList.toggle("active", b.dataset.route === currentRoute);
    });
  }

  function navigate(route, opts = {}) {
    currentRoute = route;
    document.getElementById("mobileNav").hidden = true;
    document.getElementById("searchPanel").hidden = true;

    if (route === "shop") {
      if (opts.category !== undefined) shopState.category = opts.category;
      if (opts.type !== undefined) shopState.type = opts.type;
      if (opts.search !== undefined) shopState.search = opts.search;
    }
    if (route === "product" && opts.id) {
      activeProductId = opts.id;
    }

    document.querySelectorAll(".page-view").forEach((v) => v.classList.remove("active"));
    const target = document.getElementById(`view-${route}`);
    if (target) target.classList.add("active");

    syncHeader();
    renderCurrentView(opts);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderCurrentView(opts = {}) {
    if (currentRoute === "home") renderHome();
    else if (currentRoute === "shop") renderShop();
    else if (currentRoute === "product") renderProductDetail();
    else if (currentRoute === "builder") renderBuilder();
    else if (currentRoute === "decor") renderDecorServices();
    else if (currentRoute === "wishlist") renderWishlist();
    else if (currentRoute === "cart") renderCartPage();
    else if (currentRoute === "checkout") renderCheckoutPage();
    else if (currentRoute === "confirmation") renderConfirmation();
    else if (currentRoute === "track") renderTrackPage(opts.orderId || "");
    else if (currentRoute === "account") renderAccountPage();
    else if (currentRoute === "admin")
      window.MA_ADMIN.render(document.getElementById("adminRoot"), { navigate, toast, syncHeader });
  }

  /* ==================== REUSABLE CARDS ==================== */
  function productCardHTML(p) {
    const st = S();
    const wished = st.wishlist.includes(p.id);
    return `
      <article class="product-card">
        <div class="product-media" data-open-product="${esc(p.id)}">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" />
          ${p.badge ? `<span class="prod-badge">${esc(p.badge)}</span>` : ""}
          <button class="prod-wish ${wished ? "active" : ""}" data-toggle-wish="${esc(p.id)}" type="button" aria-label="Save to wishlist">
            <svg viewBox="0 0 24 24" fill="${wished ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8"><path d="M12 20.5s-7.5-4.6-9.5-9.2C1.2 8.2 3.1 4.5 6.8 4.5c2.1 0 3.7 1.1 5.2 2.8 1.5-1.7 3.1-2.8 5.2-2.8 3.7 0 5.6 3.7 4.3 6.8-2 4.6-9.5 9.2-9.5 9.2z"/></svg>
          </button>
          <button class="prod-quick-add" data-quick-add="${esc(p.id)}" type="button">Add to Bag</button>
        </div>
        <div class="product-body">
          <div class="prod-meta">
            <span>${esc(p.type)}</span>
            <span class="prod-rating">★ ${Number(p.rating).toFixed(1)} (${p.reviews})</span>
          </div>
          <h3 class="prod-title" data-open-product="${esc(p.id)}">${esc(p.name)}</h3>
          <div class="prod-price-row">
            <span class="price-now">${fmt(p.price)}</span>
            ${p.compareAt ? `<span class="price-old">${fmt(p.compareAt)}</span>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  function serviceCardHTML(svc) {
    const tierIdx = decorTierSelection[svc.id] ?? 0;
    const tier = svc.tiers[tierIdx] || svc.tiers[0];
    return `
      <article class="service-card">
        <div class="service-media">
          <img src="${esc(svc.image)}" alt="${esc(svc.name)}" loading="lazy" />
          <span class="service-tag">${esc(svc.category)}</span>
        </div>
        <div class="service-body">
          <h3>${esc(svc.name)}</h3>
          <p>${esc(svc.description)}</p>
          <div class="service-meta">
            <span>◷ ${esc(svc.duration)}</span>
            <span>⌖ ${esc(svc.cities)}</span>
          </div>
          <div class="tier-selector">
            ${svc.tiers
              .map(
                (t, idx) => `
              <button class="tier-btn ${idx === tierIdx ? "active" : ""}" type="button" data-svc-tier="${esc(svc.id)}" data-tier-idx="${idx}">
                <strong>${esc(t.name)}</strong>
                <span>${fmt(t.price)}</span>
              </button>`
              )
              .join("")}
          </div>
          <ul class="tier-inclusions">
            ${tier.items.map((it) => `<li>${esc(it)}</li>`).join("")}
          </ul>
          <div class="service-footer">
            <div class="service-price">
              <span>${esc(tier.name)}</span>
              <strong>${fmt(tier.price)}</strong>
            </div>
            <button class="btn btn-dark btn-sm" type="button" data-book-svc="${esc(svc.id)}">Book Setup</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductEvents(container) {
    if (!container) return;
    container.querySelectorAll("[data-open-product]").forEach((el) =>
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-toggle-wish]") || e.target.closest("[data-quick-add]")) return;
        navigate("product", { id: el.dataset.openProduct });
      })
    );
    container.querySelectorAll("[data-toggle-wish]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleWishlist(btn.dataset.toggleWish);
      })
    );
    container.querySelectorAll("[data-quick-add]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const p = S().products.find((x) => x.id === btn.dataset.quickAdd);
        if (p) addToCart(p, p.variants[0] || "Standard", 1, "");
      })
    );
  }

  function bindServiceEvents(container, rerender) {
    if (!container) return;
    container.querySelectorAll("[data-svc-tier]").forEach((btn) =>
      btn.addEventListener("click", () => {
        decorTierSelection[btn.dataset.svcTier] = Number(btn.dataset.tierIdx);
        rerender();
      })
    );
    container.querySelectorAll("[data-book-svc]").forEach((btn) =>
      btn.addEventListener("click", () => openBookingModal(btn.dataset.bookSvc))
    );
  }

  /* ==================== CART & WISHLIST ACTIONS ==================== */
  function toggleWishlist(productId) {
    const st = S();
    const idx = st.wishlist.indexOf(productId);
    if (idx >= 0) {
      st.wishlist.splice(idx, 1);
      toast("Removed from wishlist.");
    } else {
      st.wishlist.push(productId);
      toast("Saved to your wishlist ♡");
    }
    window.MA_STORE.save();
    syncHeader();
    if (currentRoute === "home" || currentRoute === "shop" || currentRoute === "wishlist" || currentRoute === "product") {
      renderCurrentView();
    }
  }

  function addToCart(product, variant, qty, giftMessage, customDetails = null, openDrawer = true) {
    const st = S();
    const key = customDetails
      ? "custom-" + Date.now()
      : `${product.id}__${variant}__${giftMessage || ""}`;
    const existing = !customDetails ? st.cart.find((i) => i.key === key) : null;
    if (existing) {
      existing.qty += qty;
    } else {
      st.cart.push({
        key,
        productId: product.id,
        name: product.name,
        variant: variant || "Standard",
        price: Number(product.price),
        qty: Number(qty) || 1,
        image: product.image,
        giftMessage: giftMessage || "",
        customDetails: customDetails || null,
      });
    }
    window.MA_STORE.save();
    syncHeader();
    toast(`Added "${product.name}" to your bag.`);
    if (openDrawer) openCartDrawer();
  }

  function openCartDrawer() {
    renderCartDrawer();
    document.getElementById("cartBackdrop").hidden = false;
    document.getElementById("cartDrawer").hidden = false;
  }

  function closeCartDrawer() {
    document.getElementById("cartBackdrop").hidden = true;
    document.getElementById("cartDrawer").hidden = true;
  }

  function renderCartDrawer() {
    const st = S();
    const body = document.getElementById("drawerBody");
    const foot = document.getElementById("drawerFooter");

    if (st.cart.length === 0) {
      body.innerHTML = `
        <div class="empty-state" style="border:0;background:transparent;padding:48px 12px;">
          <h3>Your bag is empty</h3>
          <p>Explore our luxury hampers, roses, cakes, or build a custom surprise.</p>
          <button class="btn btn-dark btn-sm" id="drawerShopBtn" type="button">Explore Gifts</button>
        </div>
      `;
      foot.innerHTML = "";
      body.querySelector("#drawerShopBtn").addEventListener("click", () => {
        closeCartDrawer();
        navigate("shop");
      });
      return;
    }

    body.innerHTML = st.cart
      .map(
        (item) => `
      <div class="cart-row" style="grid-template-columns:68px 1fr;">
        <img src="${esc(item.image)}" alt="${esc(item.name)}" style="width:68px;height:86px;" />
        <div>
          <h4 style="font-size:1.08rem;">${esc(item.name)}</h4>
          <div class="cart-row-meta">${esc(item.variant)}</div>
          ${
            item.customDetails
              ? `<div class="custom-chips">${item.customDetails.map((d) => `<span>${esc(d)}</span>`).join("")}</div>`
              : ""
          }
          ${item.giftMessage ? `<div style="font-size:.73rem;color:var(--gold-deep);font-style:italic;margin-bottom:6px;">Card: “${esc(item.giftMessage)}”</div>` : ""}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
            <div class="qty-stepper" style="height:30px;">
              <button type="button" data-dqty-dec="${esc(item.key)}" style="width:28px;height:30px;">−</button>
              <span style="min-width:22px;font-size:.8rem;">${item.qty}</span>
              <button type="button" data-dqty-inc="${esc(item.key)}" style="width:28px;height:30px;">+</button>
            </div>
            <strong>${fmt(item.price * item.qty)}</strong>
          </div>
          <button class="text-btn" style="font-size:.72rem;margin-top:4px;" type="button" data-dremove="${esc(item.key)}">Remove</button>
        </div>
      </div>`
      )
      .join("");

    const totals = window.MA_STORE.computeCartTotals("Lahore");
    const freeLeft = Math.max(0, st.settings.freeDeliveryThreshold - totals.subtotal);
    const waMsg = buildCartWhatsAppText(totals);

    foot.innerHTML = `
      <div style="font-size:0.74rem;color:var(--ink-mid);text-align:center;">
        ${
          freeLeft === 0
            ? "✦ You unlocked <strong>complimentary nationwide delivery</strong>"
            : `Add <strong>${fmt(freeLeft)}</strong> more for free delivery across Pakistan`
        }
      </div>
      <div class="totals-row"><span>Subtotal</span><strong>${fmt(totals.subtotal)}</strong></div>
      ${totals.discount ? `<div class="totals-row" style="color:var(--success);"><span>Promo Discount</span><strong>−${fmt(totals.discount)}</strong></div>` : ""}
      <button class="btn btn-dark btn-block" id="drawerCheckoutBtn" type="button">Proceed to Checkout</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button class="btn btn-outline btn-sm" id="drawerViewBagBtn" type="button">View Bag</button>
        <a class="btn btn-whatsapp btn-sm" href="${window.MA_STORE.buildWhatsAppURL(waMsg)}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    `;

    body.querySelectorAll("[data-dqty-dec]").forEach((b) =>
      b.addEventListener("click", () => updateCartQty(b.dataset.dqtyDec, -1))
    );
    body.querySelectorAll("[data-dqty-inc]").forEach((b) =>
      b.addEventListener("click", () => updateCartQty(b.dataset.dqtyInc, 1))
    );
    body.querySelectorAll("[data-dremove]").forEach((b) =>
      b.addEventListener("click", () => removeCartItem(b.dataset.dremove))
    );
    foot.querySelector("#drawerCheckoutBtn").addEventListener("click", () => {
      closeCartDrawer();
      navigate("checkout");
    });
    foot.querySelector("#drawerViewBagBtn").addEventListener("click", () => {
      closeCartDrawer();
      navigate("cart");
    });
  }

  function updateCartQty(key, delta) {
    const st = S();
    const item = st.cart.find((i) => i.key === key);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) st.cart = st.cart.filter((i) => i.key !== key);
    window.MA_STORE.save();
    syncHeader();
    renderCartDrawer();
    if (currentRoute === "cart") renderCartPage();
    else if (currentRoute === "checkout") renderCheckoutPage();
  }

  function removeCartItem(key) {
    const st = S();
    st.cart = st.cart.filter((i) => i.key !== key);
    window.MA_STORE.save();
    syncHeader();
    renderCartDrawer();
    if (currentRoute === "cart") renderCartPage();
    else if (currentRoute === "checkout") renderCheckoutPage();
  }

  function buildCartWhatsAppText(totals) {
    const st = S();
    const lines = ["Hello Maison Aurelia Pakistan! I would like to place this order:", ""];
    st.cart.forEach((it, idx) => {
      lines.push(`${idx + 1}. ${it.name} (${it.variant}) × ${it.qty} — ${fmt(it.price * it.qty)}`);
      if (it.customDetails && it.customDetails.length) {
        lines.push(`   Includes: ${it.customDetails.join(", ")}`);
      }
      if (it.giftMessage) lines.push(`   Card Note: "${it.giftMessage}"`);
    });
    lines.push("", `Subtotal: ${fmt(totals.subtotal)}`);
    if (totals.discount) lines.push(`Discount: -${fmt(totals.discount)}`);
    lines.push(`Estimated Delivery: ${totals.deliveryFee === 0 ? "Free" : fmt(totals.deliveryFee)}`);
    lines.push(`Total: ${fmt(totals.total)}`);
    return lines.join("\n");
  }

  /* ==================== MODAL HELPERS ==================== */
  function openModal(html) {
    document.getElementById("modalBody").innerHTML = html;
    document.getElementById("modalBackdrop").hidden = false;
  }

  function closeModal() {
    document.getElementById("modalBackdrop").hidden = true;
    document.getElementById("modalBody").innerHTML = "";
  }

  /* ==================== VIEW: HOME ==================== */
  function renderHome() {
    const st = S();
    const catGrid = document.getElementById("homeCategoryGrid");
    catGrid.innerHTML = st.categories
      .map(
        (c) => `
      <button class="cat-card" type="button" data-home-cat="${esc(c.id)}">
        <img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy" />
        ${c.badge ? `<span class="cat-card-badge">${esc(c.badge)}</span>` : ""}
        <div class="cat-card-info">
          <h3>${esc(c.name)}</h3>
          <p>${esc(c.tagline)}</p>
        </div>
      </button>`
      )
      .join("");
    catGrid.querySelectorAll("[data-home-cat]").forEach((btn) =>
      btn.addEventListener("click", () => navigate("shop", { category: btn.dataset.homeCat, type: "all", search: "" }))
    );

    const featured = st.products.filter((p) => p.featured).slice(0, 8);
    const featEl = document.getElementById("homeFeaturedGrid");
    featEl.innerHTML = featured.map(productCardHTML).join("");
    bindProductEvents(featEl);

    const more = st.products.filter((p) => !featured.includes(p)).slice(0, 8);
    const moreEl = document.getElementById("homeMoreGrid");
    moreEl.innerHTML = more.map(productCardHTML).join("");
    bindProductEvents(moreEl);

    const decorEl = document.getElementById("homeDecorPreview");
    decorEl.innerHTML = st.decorationServices.slice(0, 3).map(serviceCardHTML).join("");
    bindServiceEvents(decorEl, renderHome);

    document.getElementById("homeTestimonials").innerHTML = st.testimonials
      .map(
        (t) => `
      <article class="testimonial-card">
        <div class="stars-row" aria-label="5 stars">★★★★★</div>
        <blockquote>“${esc(t.quote)}”</blockquote>
        <cite><strong>${esc(t.author)}</strong> · ${esc(t.city)} · ${esc(t.occasion)}</cite>
      </article>`
      )
      .join("");
  }

  /* ==================== VIEW: SHOP ==================== */
  function renderShop() {
    const st = S();
    const pillsEl = document.getElementById("shopCategoryPills");
    pillsEl.innerHTML =
      `<button class="filter-pill ${shopState.category === "all" ? "active" : ""}" data-scat="all" type="button">All Occasions</button>` +
      st.categories
        .map(
          (c) =>
            `<button class="filter-pill ${shopState.category === c.id ? "active" : ""}" data-scat="${esc(c.id)}" type="button">${esc(c.short || c.name)}</button>`
        )
        .join("");

    pillsEl.querySelectorAll("[data-scat]").forEach((btn) =>
      btn.addEventListener("click", () => {
        shopState.category = btn.dataset.scat;
        renderShop();
      })
    );

    const activeCat = st.categories.find((c) => c.id === shopState.category);
    document.getElementById("shopEyebrow").textContent = activeCat ? activeCat.badge || "Collection" : "All Collections";
    document.getElementById("shopTitle").textContent = activeCat ? activeCat.name : "The Complete Gifting Collection";
    document.getElementById("shopSubtitle").textContent = activeCat
      ? activeCat.tagline
      : "Fresh flowers, balloons, celebration cakes, chocolates, perfumes, couture fashion, watches, jewelry, personalized gifts, and luxury hampers.";

    document.getElementById("shopTypeFilter").value = shopState.type;
    document.getElementById("shopSortSelect").value = shopState.sort;
    document.getElementById("shopSearchInput").value = shopState.search;

    let items = st.products.filter((p) => {
      const catOk =
        shopState.category === "all" ||
        p.category === shopState.category ||
        (p.extraCategories || []).includes(shopState.category);
      const typeOk = shopState.type === "all" || p.type === shopState.type;
      const q = shopState.search.trim().toLowerCase();
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catOk && typeOk && searchOk;
    });

    if (shopState.sort === "price-asc") items.sort((a, b) => a.price - b.price);
    else if (shopState.sort === "price-desc") items.sort((a, b) => b.price - a.price);
    else if (shopState.sort === "rating") items.sort((a, b) => b.rating - a.rating);

    const hasFilters = shopState.category !== "all" || shopState.type !== "all" || shopState.search.trim() !== "";
    document.getElementById("shopClearFiltersBtn").hidden = !hasFilters;
    document.getElementById("shopResultsCount").textContent = `Showing ${items.length} ${items.length === 1 ? "gift" : "gifts"}`;

    const grid = document.getElementById("shopProductGrid");
    const empty = document.getElementById("shopEmptyState");
    if (items.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
    } else {
      empty.hidden = true;
      grid.innerHTML = items.map(productCardHTML).join("");
      bindProductEvents(grid);
    }
  }

  /* ==================== VIEW: PRODUCT DETAIL ==================== */
  function renderProductDetail() {
    const st = S();
    const p = st.products.find((x) => x.id === activeProductId) || st.products[0];
    if (!p) return;
    const cat = st.categories.find((c) => c.id === p.category);
    let selectedVariant = p.variants[0] || "Standard";
    let selectedRibbon = "Blush Pink Satin";
    let qty = 1;
    const wished = st.wishlist.includes(p.id);

    document.getElementById("pdpBreadcrumb").innerHTML = `
      <button type="button" data-bc="home">Home</button> ›
      <button type="button" data-bc="shop">Shop</button> ›
      ${cat ? `<button type="button" data-bc-cat="${esc(cat.id)}">${esc(cat.name)}</button> ›` : ""}
      <span>${esc(p.name)}</span>
    `;
    document.getElementById("pdpBreadcrumb").querySelectorAll("[data-bc]").forEach((b) =>
      b.addEventListener("click", () => navigate(b.dataset.bc))
    );
    const bcCat = document.getElementById("pdpBreadcrumb").querySelector("[data-bc-cat]");
    if (bcCat) bcCat.addEventListener("click", () => navigate("shop", { category: bcCat.dataset.bcCat }));

    const layout = document.getElementById("pdpLayout");
    layout.innerHTML = `
      <div class="pdp-gallery">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" />
      </div>
      <div class="pdp-info">
        <p class="eyebrow">${esc(p.type)} · SKU ${esc(p.sku)}</p>
        <h1>${esc(p.name)}</h1>
        <div style="display:flex;align-items:center;gap:12px;font-size:.82rem;">
          <span class="prod-rating">★★★★★ ${Number(p.rating).toFixed(1)}</span>
          <span style="color:var(--ink-muted);">${p.reviews} verified reviews</span>
          <span class="status-pill ${p.stock > 5 ? "status-green" : "status-amber"}">${p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}</span>
        </div>
        <div class="pdp-price">
          <span>${fmt(p.price)}</span>
          ${p.compareAt ? `<span class="price-old" style="font-size:.98rem;">${fmt(p.compareAt)}</span>` : ""}
        </div>
        <p class="pdp-desc">${esc(p.description)}</p>

        <div class="option-group">
          <span class="option-label">Select Edition / Size</span>
          <div class="variant-chips" id="pdpVariantChips">
            ${p.variants
              .map((v, i) => `<button type="button" class="variant-chip ${i === 0 ? "active" : ""}" data-pvar="${esc(v)}">${esc(v)}</button>`)
              .join("")}
          </div>
        </div>

        <div class="option-group">
          <span class="option-label">Complimentary Satin Ribbon</span>
          <div class="variant-chips" id="pdpRibbonChips">
            ${["Blush Pink Satin", "Champagne Gold Satin", "Ivory Silk", "Espresso Noir"]
              .map((r, i) => `<button type="button" class="variant-chip ${i === 0 ? "active" : ""}" data-prib="${esc(r)}">${esc(r)}</button>`)
              .join("")}
          </div>
        </div>

        <div class="form-field">
          <label for="pdpCardMsg">Handwritten Calligraphy Gift Card (Free)</label>
          <textarea class="form-control" id="pdpCardMsg" rows="2" placeholder="Write a heartfelt note or name to be printed on our pressed-cotton card..."></textarea>
        </div>

        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
          <div class="qty-stepper">
            <button type="button" id="pdpQtyDec">−</button>
            <span id="pdpQtyVal">1</span>
            <button type="button" id="pdpQtyInc">+</button>
          </div>
          <button class="btn btn-dark" style="flex:1;" id="pdpAddBtn" type="button">Add to Bag</button>
          <button class="btn btn-outline" id="pdpWishBtn" type="button">${wished ? "♥ Saved" : "♡ Save"}</button>
        </div>

        <div class="pdp-actions">
          <button class="btn btn-gold" style="flex:1;" id="pdpBuyNowBtn" type="button">Buy Now</button>
          <a class="btn btn-whatsapp" style="flex:1;" id="pdpWaBtn" href="#" target="_blank" rel="noopener">Order on WhatsApp</a>
        </div>

        <div class="pdp-includes">
          <h4>What’s Included</h4>
          <ul class="luxury-list" style="margin:0;">
            ${(p.includes || []).map((i) => `<li>${esc(i)}</li>`).join("")}
          </ul>
        </div>

        <div style="font-size:0.78rem;color:var(--ink-muted);display:flex;flex-wrap:wrap;gap:14px;">
          <span>✦ Same-day in LHR / KHI / ISB</span>
          <span>✦ COD, JazzCash &amp; EasyPaisa</span>
          <span>✦ Wax-sealed luxury packaging</span>
        </div>
      </div>
    `;

    const updateWa = () => {
      const msg = layout.querySelector("#pdpCardMsg").value.trim();
      const text = `Hello Maison Aurelia! I want to order:\n• ${p.name}\n• Option: ${selectedVariant}\n• Ribbon: ${selectedRibbon}\n• Qty: ${qty}\n• Total: ${fmt(p.price * qty)}${msg ? `\n• Card Note: "${msg}"` : ""}`;
      layout.querySelector("#pdpWaBtn").href = window.MA_STORE.buildWhatsAppURL(text);
    };
    updateWa();

    layout.querySelectorAll("[data-pvar]").forEach((b) =>
      b.addEventListener("click", () => {
        selectedVariant = b.dataset.pvar;
        layout.querySelectorAll("[data-pvar]").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        updateWa();
      })
    );
    layout.querySelectorAll("[data-prib]").forEach((b) =>
      b.addEventListener("click", () => {
        selectedRibbon = b.dataset.prib;
        layout.querySelectorAll("[data-prib]").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        updateWa();
      })
    );
    layout.querySelector("#pdpCardMsg").addEventListener("input", updateWa);
    layout.querySelector("#pdpQtyDec").addEventListener("click", () => {
      if (qty > 1) qty--;
      layout.querySelector("#pdpQtyVal").textContent = qty;
      updateWa();
    });
    layout.querySelector("#pdpQtyInc").addEventListener("click", () => {
      qty++;
      layout.querySelector("#pdpQtyVal").textContent = qty;
      updateWa();
    });
    layout.querySelector("#pdpAddBtn").addEventListener("click", () => {
      addToCart(p, `${selectedVariant} · ${selectedRibbon}`, qty, layout.querySelector("#pdpCardMsg").value.trim());
    });
    layout.querySelector("#pdpBuyNowBtn").addEventListener("click", () => {
      addToCart(p, `${selectedVariant} · ${selectedRibbon}`, qty, layout.querySelector("#pdpCardMsg").value.trim(), null, false);
      navigate("checkout");
    });
    layout.querySelector("#pdpWishBtn").addEventListener("click", () => toggleWishlist(p.id));

    const related = st.products.filter((x) => x.id !== p.id).slice(0, 4);
    const relGrid = document.getElementById("pdpRelatedGrid");
    relGrid.innerHTML = related.map(productCardHTML).join("");
    bindProductEvents(relGrid);
  }

  /* ==================== VIEW: BUILD YOUR OWN SURPRISE ==================== */
  function computeBuilderSummary() {
    const bo = S().builderOptions;
    const occasion = bo.occasions.find((o) => o.id === builderDraft.occasionId) || bo.occasions[0];
    const theme = bo.themes.find((t) => t.id === builderDraft.themeId) || bo.themes[0];
    const basket = bo.baskets.find((b) => b.id === builderDraft.basketId) || bo.baskets[0];
    const surprise = bo.surpriseArrangements.find((s) => s.id === builderDraft.surpriseId) || bo.surpriseArrangements[0];

    const bfItems = bo.balloonsAndFlowers.filter((i) => builderDraft.selectedBF.includes(i.id));
    const ccItems = bo.cakesAndChocolates.filter((i) => builderDraft.selectedCC.includes(i.id));
    const gfItems = bo.giftsAndFashion.filter((i) => builderDraft.selectedGF.includes(i.id));

    const lines = [
      { label: `Theme: ${theme.label}`, price: theme.price },
      { label: `Basket: ${basket.name}`, price: basket.price },
      ...bfItems.map((i) => ({ label: i.name, price: i.price })),
      ...ccItems.map((i) => ({ label: i.name, price: i.price })),
      ...gfItems.map((i) => ({ label: i.name, price: i.price })),
    ];
    if (surprise.price > 0) lines.push({ label: surprise.name, price: surprise.price });

    const total = lines.reduce((s, l) => s + Number(l.price), 0);
    return { occasion, theme, basket, surprise, bfItems, ccItems, gfItems, lines, total };
  }

  function renderBuilder() {
    const st = S();
    const bo = st.builderOptions;
    const sum = computeBuilderSummary();
    const root = document.getElementById("builderLayout");

    const toggleMulti = (arrKey, id) => {
      const idx = builderDraft[arrKey].indexOf(id);
      if (idx >= 0) builderDraft[arrKey].splice(idx, 1);
      else builderDraft[arrKey].push(id);
      renderBuilder();
    };

    root.innerHTML = `
      <div class="builder-steps">
        <!-- Step 1: Occasion -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">1</span>
            <div><h3>Select Your Occasion</h3><p>Choose the celebration we are styling for you</p></div>
          </div>
          <div class="builder-chip-grid">
            ${bo.occasions
              .map(
                (o) => `<button type="button" class="b-choice-btn ${builderDraft.occasionId === o.id ? "active" : ""}" data-b-occ="${esc(o.id)}">✦ ${esc(o.label)}</button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Step 2: Decoration Theme -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">2</span>
            <div><h3>Choose a Decoration Theme</h3><p>Sets your ribbon, wrapping palette &amp; presentation mood</p></div>
          </div>
          <div class="b-theme-grid">
            ${bo.themes
              .map(
                (t) => `
              <button type="button" class="theme-option ${builderDraft.themeId === t.id ? "active" : ""}" data-b-theme="${esc(t.id)}">
                <span class="theme-swatch" style="background:${esc(t.swatch)};"></span>
                <div>
                  <strong>${esc(t.label)} · ${fmt(t.price)}</strong>
                  <span>${esc(t.desc)}</span>
                </div>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Step 3: Balloons & Flowers -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">3</span>
            <div><h3>Select Balloons &amp; Fresh Flowers</h3><p>Click to select multiple bouquets or helium balloon clusters</p></div>
          </div>
          <div class="builder-item-grid">
            ${bo.balloonsAndFlowers
              .map(
                (i) => `
              <button type="button" class="b-item ${builderDraft.selectedBF.includes(i.id) ? "selected" : ""}" data-b-bf="${esc(i.id)}">
                <img src="${esc(i.image)}" alt="${esc(i.name)}" loading="lazy" />
                <div class="b-item-body"><strong>${esc(i.name)}</strong><span>${fmt(i.price)}</span></div>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Step 4: Cakes & Chocolates -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">4</span>
            <div><h3>Add Cakes &amp; Artisan Chocolates</h3><p>Freshly baked daily and paired with Belgian gold-leaf pralines</p></div>
          </div>
          <div class="builder-item-grid">
            ${bo.cakesAndChocolates
              .map(
                (i) => `
              <button type="button" class="b-item ${builderDraft.selectedCC.includes(i.id) ? "selected" : ""}" data-b-cc="${esc(i.id)}">
                <img src="${esc(i.image)}" alt="${esc(i.name)}" loading="lazy" />
                <div class="b-item-body"><strong>${esc(i.name)}</strong><span>${fmt(i.price)}</span></div>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Step 5: Gifts, Clothes, Shoes & Perfumes -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">5</span>
            <div><h3>Choose Gifts, Perfumes, Clothes &amp; Shoes</h3><p>Elevate your hamper with heirloom luxury keepsakes</p></div>
          </div>
          <div class="builder-item-grid">
            ${bo.giftsAndFashion
              .map(
                (i) => `
              <button type="button" class="b-item ${builderDraft.selectedGF.includes(i.id) ? "selected" : ""}" data-b-gf="${esc(i.id)}">
                <img src="${esc(i.image)}" alt="${esc(i.name)}" loading="lazy" />
                <div class="b-item-body"><strong>${esc(i.name)}</strong><span>${fmt(i.price)}</span></div>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Step 6: Gift Basket -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">6</span>
            <div><h3>Select a Gift Basket or Keepsake Box</h3><p>Your presentation vessel dressed in silk tissue &amp; wax seal</p></div>
          </div>
          <div class="builder-item-grid" style="grid-template-columns:repeat(2,1fr);">
            ${bo.baskets
              .map(
                (b) => `
              <button type="button" class="b-item ${builderDraft.basketId === b.id ? "selected" : ""}" data-b-basket="${esc(b.id)}">
                <img src="${esc(b.image)}" alt="${esc(b.name)}" loading="lazy" />
                <div class="b-item-body"><strong>${esc(b.name)}</strong><span>${fmt(b.price)}</span></div>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Step 7: Personalization, Schedule & Special Surprise -->
        <div class="builder-card">
          <div class="builder-card-head">
            <span class="step-badge">7</span>
            <div><h3>Personalized Message, Delivery &amp; Surprise Reveal</h3><p>Choose delivery date, slot, and optional dramatic reveal</p></div>
          </div>
          <div class="form-grid-2" style="margin-bottom:16px;">
            <div class="form-field">
              <label>Recipient Name</label>
              <input class="form-control" id="bRecName" value="${esc(builderDraft.recipientName)}" placeholder="e.g., Ayesha Khan" />
            </div>
            <div class="form-field">
              <label>Delivery City (Pakistan)</label>
              <select class="form-control" id="bCity">
                ${st.settings.deliveryZones.map((z) => `<option value="${esc(z.city)}" ${builderDraft.city === z.city ? "selected" : ""}>${esc(z.city)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label>Delivery Date</label>
              <input class="form-control" type="date" id="bDate" value="${esc(builderDraft.deliveryDate)}" />
            </div>
            <div class="form-field">
              <label>Delivery Time Slot</label>
              <select class="form-control" id="bSlot">
                ${bo.timeSlots.map((s) => `<option value="${esc(s)}" ${builderDraft.timeSlot === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field span-2">
              <label>Personalized Calligraphy Message</label>
              <textarea class="form-control" id="bMsg" rows="3">${esc(builderDraft.message)}</textarea>
            </div>
          </div>

          <div class="option-label" style="margin-bottom:8px;">Special Surprise Arrangement</div>
          <div style="display:grid;gap:8px;">
            ${bo.surpriseArrangements
              .map(
                (sa) => `
              <button type="button" class="b-choice-btn ${builderDraft.surpriseId === sa.id ? "active" : ""}" data-b-sa="${esc(sa.id)}" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
                <div>
                  <strong style="display:block;">${esc(sa.name)}</strong>
                  <span style="font-size:.73rem;color:var(--ink-muted);font-weight:400;">${esc(sa.desc)}</span>
                </div>
                <strong style="color:var(--gold-deep);white-space:nowrap;">${sa.price === 0 ? "Included" : fmt(sa.price)}</strong>
              </button>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <!-- Sticky Live Price Summary -->
      <aside class="builder-summary">
        <div>
          <p class="eyebrow">Live Custom Summary</p>
          <h3>${esc(sum.occasion.label)}</h3>
        </div>
        <div class="summary-lines">
          ${sum.lines
            .map(
              (l) => `<div class="summary-line"><span>${esc(l.label)}</span><strong>${fmt(l.price)}</strong></div>`
            )
            .join("")}
        </div>
        <div style="font-size:0.76rem;color:var(--ink-muted);background:var(--surface-soft);padding:10px 12px;border-radius:var(--radius-sm);border:1px solid var(--border);">
          <div><strong>City:</strong> ${esc(builderDraft.city)}</div>
          <div><strong>Schedule:</strong> ${esc(builderDraft.deliveryDate)} · ${esc(builderDraft.timeSlot)}</div>
          ${builderDraft.recipientName ? `<div><strong>For:</strong> ${esc(builderDraft.recipientName)}</div>` : ""}
        </div>
        <div class="summary-total">
          <span>Package Total</span>
          <strong>${fmt(sum.total)}</strong>
        </div>
        <button class="btn btn-dark btn-block" id="builderAddBtn" type="button">Add Custom Surprise to Bag</button>
        <button class="btn btn-gold btn-block" id="builderBuyNowBtn" type="button">Place Customized Order Now</button>
        <a class="btn btn-whatsapp btn-block" id="builderWaBtn" href="#" target="_blank" rel="noopener">Order Custom via WhatsApp</a>
        <button class="text-btn" id="builderSaveBtn" type="button" style="text-align:center;">Save design to my account</button>
      </aside>
    `;

    // Bind builder controls
    root.querySelectorAll("[data-b-occ]").forEach((b) =>
      b.addEventListener("click", () => {
        builderDraft.occasionId = b.dataset.bOcc;
        renderBuilder();
      })
    );
    root.querySelectorAll("[data-b-theme]").forEach((b) =>
      b.addEventListener("click", () => {
        builderDraft.themeId = b.dataset.bTheme;
        renderBuilder();
      })
    );
    root.querySelectorAll("[data-b-bf]").forEach((b) => b.addEventListener("click", () => toggleMulti("selectedBF", b.dataset.bBf)));
    root.querySelectorAll("[data-b-cc]").forEach((b) => b.addEventListener("click", () => toggleMulti("selectedCC", b.dataset.bCc)));
    root.querySelectorAll("[data-b-gf]").forEach((b) => b.addEventListener("click", () => toggleMulti("selectedGF", b.dataset.bGf)));
    root.querySelectorAll("[data-b-basket]").forEach((b) =>
      b.addEventListener("click", () => {
        builderDraft.basketId = b.dataset.bBasket;
        renderBuilder();
      })
    );
    root.querySelectorAll("[data-b-sa]").forEach((b) =>
      b.addEventListener("click", () => {
        builderDraft.surpriseId = b.dataset.bSa;
        renderBuilder();
      })
    );

    const syncFields = () => {
      builderDraft.recipientName = root.querySelector("#bRecName").value;
      builderDraft.city = root.querySelector("#bCity").value;
      builderDraft.deliveryDate = root.querySelector("#bDate").value;
      builderDraft.timeSlot = root.querySelector("#bSlot").value;
      builderDraft.message = root.querySelector("#bMsg").value;
      const waText = [
        `Hello Maison Aurelia Pakistan! I built a custom surprise package:`,
        `Occasion: ${sum.occasion.label}`,
        `Theme: ${sum.theme.label}`,
        `Items: ${sum.lines.map((l) => l.label).join(", ")}`,
        `Recipient: ${builderDraft.recipientName || "TBD"} | City: ${builderDraft.city}`,
        `Schedule: ${builderDraft.deliveryDate} (${builderDraft.timeSlot})`,
        `Card Note: "${builderDraft.message}"`,
        `Total Estimate: ${fmt(sum.total)}`,
      ].join("\n");
      root.querySelector("#builderWaBtn").href = window.MA_STORE.buildWhatsAppURL(waText);
    };
    ["#bRecName", "#bCity", "#bDate", "#bSlot", "#bMsg"].forEach((id) => {
      root.querySelector(id).addEventListener("input", syncFields);
      root.querySelector(id).addEventListener("change", syncFields);
    });
    syncFields();

    const pushBuilderToCart = (goCheckout = false) => {
      syncFields();
      const customObj = {
        id: "custom-surprise-" + Date.now(),
        name: `Custom Surprise Package (${sum.occasion.label})`,
        price: sum.total,
        image: sum.basket.image,
      };
      const details = [
        ...sum.bfItems.map((i) => i.name),
        ...sum.ccItems.map((i) => i.name),
        ...sum.gfItems.map((i) => i.name),
        sum.basket.name,
        sum.surprise.name,
      ];
      addToCart(
        customObj,
        `${sum.theme.label} · ${builderDraft.deliveryDate} · ${builderDraft.city}`,
        1,
        builderDraft.message,
        details,
        !goCheckout
      );
      if (goCheckout) navigate("checkout");
    };

    root.querySelector("#builderAddBtn").addEventListener("click", () => pushBuilderToCart(false));
    root.querySelector("#builderBuyNowBtn").addEventListener("click", () => pushBuilderToCart(true));
    root.querySelector("#builderSaveBtn").addEventListener("click", () => {
      st.savedSurprises.unshift({
        id: "SAV-" + Date.now(),
        occasion: sum.occasion.label,
        theme: sum.theme.label,
        total: sum.total,
        itemsCount: sum.lines.length,
        date: builderDraft.deliveryDate,
      });
      window.MA_STORE.save();
      toast("Custom surprise saved to your account!");
    });
  }

  /* ==================== VIEW: EVENT DECORATION SERVICES ==================== */
  function renderDecorServices() {
    const grid = document.getElementById("decorServicesGrid");
    grid.innerHTML = S().decorationServices.map(serviceCardHTML).join("");
    bindServiceEvents(grid, renderDecorServices);
  }

  function openBookingModal(serviceId) {
    const st = S();
    const svc = st.decorationServices.find((x) => x.id === serviceId);
    if (!svc) return;
    const tier = svc.tiers[decorTierSelection[svc.id] ?? 0] || svc.tiers[0];

    openModal(`
      <p class="eyebrow">Book Event Styling</p>
      <h2 style="font-size:2rem;margin-bottom:6px;">${esc(svc.name)}</h2>
      <p style="font-size:0.86rem;color:var(--gold-deep);font-weight:600;margin:0 0 18px;">${esc(tier.name)} Package · ${fmt(tier.price)}</p>
      <form id="decorBookingForm" class="form-grid-2">
        <div class="form-field"><label>Your Full Name</label><input class="form-control" name="customerName" required placeholder="e.g., Usman Raza" /></div>
        <div class="form-field"><label>Phone / WhatsApp</label><input class="form-control" name="phone" required placeholder="0300-1234567" /></div>
        <div class="form-field"><label>Email</label><input class="form-control" type="email" name="email" required placeholder="you@example.pk" /></div>
        <div class="form-field">
          <label>City</label>
          <select class="form-control" name="city">
            ${st.settings.deliveryZones.map((z) => `<option value="${esc(z.city)}">${esc(z.city)}</option>`).join("")}
          </select>
        </div>
        <div class="form-field"><label>Event Date</label><input class="form-control" type="date" name="eventDate" required value="${new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10)}" /></div>
        <div class="form-field"><label>Setup Time</label><input class="form-control" name="eventTime" value="6:00 PM" required /></div>
        <div class="form-field span-2"><label>Venue / Home Address</label><input class="form-control" name="venueAddress" required placeholder="House, street, phase/sector..." /></div>
        <div class="form-field span-2"><label>Color Theme / Custom Notes</label><textarea class="form-control" name="notes" rows="2" placeholder="Blush pink & champagne gold, flowers preference, surprise timing..."></textarea></div>
        <div class="form-field span-2" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
          <button class="btn btn-dark" style="flex:1;" type="submit">Confirm Booking Request</button>
          <a class="btn btn-whatsapp" href="${window.MA_STORE.buildWhatsAppURL(`Hello! I'd like to book ${svc.name} (${tier.name} - ${fmt(tier.price)}).`)}" target="_blank" rel="noopener">Book via WhatsApp</a>
        </div>
      </form>
    `);

    document.getElementById("decorBookingForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const booking = {
        id: window.MA_STORE.generateBookingId(),
        serviceId: svc.id,
        serviceName: svc.name,
        tierName: tier.name,
        price: tier.price,
        customerName: fd.get("customerName").trim(),
        phone: fd.get("phone").trim(),
        email: fd.get("email").trim(),
        city: fd.get("city"),
        venueAddress: fd.get("venueAddress").trim(),
        eventDate: fd.get("eventDate"),
        eventTime: fd.get("eventTime").trim(),
        theme: "Blush Pink & Champagne Gold",
        notes: fd.get("notes").trim(),
        status: "Pending Review",
        stylist: "Assigning Lead Stylist",
        createdAt: new Date().toISOString(),
      };
      st.bookings.unshift(booking);
      window.MA_STORE.save();
      closeModal();
      openModal(`
        <div style="text-align:center;padding:12px;">
          <div class="confirm-icon">✓</div>
          <p class="eyebrow">Booking Received</p>
          <h2 style="font-size:2.1rem;margin-bottom:8px;">Thank You, ${esc(booking.customerName)}</h2>
          <div class="order-id-pill">${esc(booking.id)}</div>
          <p style="font-size:0.88rem;color:var(--ink-mid);">Our senior event stylist will call/WhatsApp you shortly to confirm <strong>${esc(svc.name)} (${esc(tier.name)})</strong> in ${esc(booking.city)} for ${esc(booking.eventDate)}.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px;">
            <a class="btn btn-whatsapp btn-sm" href="${window.MA_STORE.buildWhatsAppURL(`Booking ID: ${booking.id}\nService: ${svc.name} (${tier.name})\nDate: ${booking.eventDate} at ${booking.eventTime}\nCity: ${booking.city}`)}" target="_blank" rel="noopener">Confirm on WhatsApp</a>
            <button class="btn btn-outline btn-sm" id="modalDoneBtn" type="button">Done</button>
          </div>
        </div>
      `);
      document.getElementById("modalDoneBtn").addEventListener("click", closeModal);
      toast(`Event booking ${booking.id} submitted!`);
    });
  }

  /* ==================== VIEW: WISHLIST ==================== */
  function renderWishlist() {
    const st = S();
    const items = st.products.filter((p) => st.wishlist.includes(p.id));
    const grid = document.getElementById("wishlistGrid");
    const empty = document.getElementById("wishlistEmpty");
    if (items.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
    } else {
      empty.hidden = true;
      grid.innerHTML = items.map(productCardHTML).join("");
      bindProductEvents(grid);
    }
  }

  /* ==================== VIEW: CART PAGE ==================== */
  function renderCartPage() {
    const st = S();
    const root = document.getElementById("cartPageRoot");
    if (st.cart.length === 0) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>Your shopping bag is currently empty</h3>
          <p>Discover curated hampers, roses, cakes, or craft your own custom surprise.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button class="btn btn-dark" id="cpShopBtn" type="button">Shop Gifts</button>
            <button class="btn btn-gold" id="cpBuildBtn" type="button">Build Your Own Surprise</button>
          </div>
        </div>
      `;
      root.querySelector("#cpShopBtn").addEventListener("click", () => navigate("shop"));
      root.querySelector("#cpBuildBtn").addEventListener("click", () => navigate("builder"));
      return;
    }

    const totals = window.MA_STORE.computeCartTotals("Lahore");
    const waUrl = window.MA_STORE.buildWhatsAppURL(buildCartWhatsAppText(totals));

    root.innerHTML = `
      <div class="cart-page-layout">
        <div class="cart-card">
          ${st.cart
            .map(
              (item) => `
            <div class="cart-row">
              <img src="${esc(item.image)}" alt="${esc(item.name)}" />
              <div>
                <h4>${esc(item.name)}</h4>
                <div class="cart-row-meta">${esc(item.variant)}</div>
                ${
                  item.customDetails
                    ? `<div class="custom-chips">${item.customDetails.map((d) => `<span>${esc(d)}</span>`).join("")}</div>`
                    : ""
                }
                ${item.giftMessage ? `<div style="font-size:.78rem;color:var(--gold-deep);font-style:italic;margin-bottom:8px;">Calligraphy Note: “${esc(item.giftMessage)}”</div>` : ""}
                <div style="display:flex;align-items:center;gap:14px;">
                  <div class="qty-stepper">
                    <button type="button" data-cqty-dec="${esc(item.key)}">−</button>
                    <span>${item.qty}</span>
                    <button type="button" data-cqty-inc="${esc(item.key)}">+</button>
                  </div>
                  <button class="text-btn" type="button" data-cremove="${esc(item.key)}">Remove</button>
                </div>
              </div>
              <div style="text-align:right;font-weight:600;">${fmt(item.price * item.qty)}</div>
            </div>`
            )
            .join("")}
        </div>

        <aside class="summary-box">
          <h3>Order Summary</h3>
          <div class="promo-row">
            <input class="form-control" id="promoInput" placeholder="Promo (AURELIA10)" value="${esc(st.appliedPromo || "")}" />
            <button class="btn btn-outline btn-sm" id="applyPromoBtn" type="button">Apply</button>
          </div>
          <div class="totals-row"><span>Subtotal</span><span>${fmt(totals.subtotal)}</span></div>
          ${totals.discount ? `<div class="totals-row" style="color:var(--success);"><span>Discount (${esc(st.appliedPromo)})</span><span>−${fmt(totals.discount)}</span></div>` : ""}
          <div class="totals-row"><span>Delivery (Est. Lahore)</span><span>${totals.deliveryFee === 0 ? "Free" : fmt(totals.deliveryFee)}</span></div>
          <div class="totals-row grand"><span>Estimated Total</span><span>${fmt(totals.total)}</span></div>
          <button class="btn btn-dark btn-block" id="cpCheckoutBtn" type="button">Proceed to Checkout</button>
          <a class="btn btn-whatsapp btn-block" href="${waUrl}" target="_blank" rel="noopener">Order via WhatsApp</a>
        </aside>
      </div>
    `;

    root.querySelectorAll("[data-cqty-dec]").forEach((b) =>
      b.addEventListener("click", () => updateCartQty(b.dataset.cqtyDec, -1))
    );
    root.querySelectorAll("[data-cqty-inc]").forEach((b) =>
      b.addEventListener("click", () => updateCartQty(b.dataset.cqtyInc, 1))
    );
    root.querySelectorAll("[data-cremove]").forEach((b) =>
      b.addEventListener("click", () => removeCartItem(b.dataset.cremove))
    );
    root.querySelector("#applyPromoBtn").addEventListener("click", () => {
      const code = root.querySelector("#promoInput").value.trim().toUpperCase();
      const valid = st.settings.promoCodes.find((p) => p.code.toUpperCase() === code && p.active);
      if (!code) {
        st.appliedPromo = null;
        window.MA_STORE.save();
        renderCartPage();
        return;
      }
      if (valid) {
        st.appliedPromo = valid.code;
        window.MA_STORE.save();
        toast(`Promo applied: ${valid.label}`);
      } else {
        toast("Invalid promo code. Try AURELIA10 or WELCOME500.");
      }
      renderCartPage();
    });
    root.querySelector("#cpCheckoutBtn").addEventListener("click", () => navigate("checkout"));
  }

  /* ==================== VIEW: CHECKOUT ==================== */
  function renderCheckoutPage() {
    const st = S();
    const root = document.getElementById("checkoutPageRoot");
    if (st.cart.length === 0) {
      navigate("cart");
      return;
    }

    let selectedCity = (st.currentUser && st.currentUser.city) || "Lahore";
    let selectedSlot = st.builderOptions.timeSlots[2];
    let selectedPayment = "cod";
    const payEntries = Object.entries(st.settings.payments).filter(([, v]) => v.enabled);
    if (payEntries.length && !payEntries.some(([k]) => k === selectedPayment)) selectedPayment = payEntries[0][0];

    const renderForm = () => {
      const totals = window.MA_STORE.computeCartTotals(selectedCity, selectedSlot);
      const u = st.currentUser || {};

      root.innerHTML = `
        <form id="checkoutForm" class="checkout-layout">
          <div style="display:grid;gap:22px;">
            <div class="checkout-panel">
              <h3 style="font-size:1.6rem;margin-bottom:16px;">1. Sender &amp; Surprise Delivery Details</h3>
              <div class="form-grid-2">
                <div class="form-field"><label>Your Name (Sender)</label><input class="form-control" name="customerName" value="${esc(u.name || "")}" required /></div>
                <div class="form-field"><label>Your Phone / WhatsApp</label><input class="form-control" name="customerPhone" value="${esc(u.phone || "")}" placeholder="0300-1234567" required /></div>
                <div class="form-field"><label>Your Email</label><input class="form-control" type="email" name="customerEmail" value="${esc(u.email || "")}" required /></div>
                <div class="form-field"><label>Recipient Name</label><input class="form-control" name="recipientName" placeholder="Who is receiving this surprise?" required /></div>
                <div class="form-field"><label>Recipient Phone</label><input class="form-control" name="recipientPhone" placeholder="0321-0000000" required /></div>
                <div class="form-field">
                  <label>Delivery City (Pakistan)</label>
                  <select class="form-control" name="city" id="coCitySelect">
                    ${st.settings.deliveryZones.map((z) => `<option value="${esc(z.city)}" ${selectedCity === z.city ? "selected" : ""}>${esc(z.city)} (${z.fee === 0 ? "Free" : fmt(z.fee)} · ${esc(z.eta)})</option>`).join("")}
                  </select>
                </div>
                <div class="form-field span-2"><label>Complete Street / House / Apartment Address</label><input class="form-control" name="address" required placeholder="House #, Street #, Block/Sector/Phase" /></div>
                <div class="form-field"><label>Delivery Date</label><input class="form-control" type="date" name="deliveryDate" value="${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}" required /></div>
                <div class="form-field">
                  <label>Preferred Time Slot</label>
                  <select class="form-control" name="timeSlot" id="coSlotSelect">
                    ${st.builderOptions.timeSlots.map((s) => `<option value="${esc(s)}" ${selectedSlot === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
                  </select>
                </div>
                <div class="form-field span-2"><label>Gift Card Message (Printed Free)</label><textarea class="form-control" name="giftMessage" rows="2" placeholder="Optional note for our calligraphy card..."></textarea></div>
                <div class="form-field span-2">
                  <label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:.84rem;">
                    <input type="checkbox" name="isAnonymous" /> Keep sender identity anonymous (Secret Surprise)
                  </label>
                </div>
              </div>
            </div>

            <div class="checkout-panel">
              <h3 style="font-size:1.6rem;margin-bottom:16px;">2. Payment Method (Pakistan)</h3>
              <div class="payment-options">
                ${payEntries
                  .map(
                    ([key, cfg]) => `
                  <label class="pay-option ${selectedPayment === key ? "active" : ""}">
                    <div class="pay-option-head">
                      <input type="radio" name="paymentMethod" value="${key}" ${selectedPayment === key ? "checked" : ""} />
                      <span>${esc(cfg.label)}</span>
                    </div>
                    ${
                      selectedPayment === key
                        ? `
                      <div class="pay-option-details">
                        <span>${esc(cfg.instructions)}</span>
                        ${cfg.accountNumber ? `<div class="account-pill">Account: ${esc(cfg.accountNumber)} ${cfg.accountTitle ? `· ${esc(cfg.accountTitle)}` : ""} ${cfg.tillId ? `· Till ID: ${esc(cfg.tillId)}` : ""}</div>` : ""}
                        ${cfg.iban ? `<div class="account-pill">${esc(cfg.bankName)} · IBAN: ${esc(cfg.iban)}</div>` : ""}
                        ${
                          key !== "cod" && key !== "card"
                            ? `<input class="form-control" name="transactionRef" placeholder="Enter Transaction ID / Payment Reference (optional for demo)" />`
                            : ""
                        }
                      </div>`
                        : ""
                    }
                  </label>`
                  )
                  .join("")}
              </div>
            </div>
          </div>

          <aside class="summary-box">
            <h3>Order Summary</h3>
            <div style="display:grid;gap:8px;max-height:240px;overflow-y:auto;">
              ${st.cart
                .map(
                  (i) => `
                <div style="display:flex;justify-content:space-between;gap:10px;font-size:.82rem;">
                  <span>${i.qty}× ${esc(i.name)}</span>
                  <strong>${fmt(i.price * i.qty)}</strong>
                </div>`
                )
                .join("")}
            </div>
            <div class="totals-row" style="border-top:1px solid var(--border);padding-top:10px;"><span>Subtotal</span><span>${fmt(totals.subtotal)}</span></div>
            ${totals.discount ? `<div class="totals-row" style="color:var(--success);"><span>Promo (${esc(st.appliedPromo)})</span><span>−${fmt(totals.discount)}</span></div>` : ""}
            <div class="totals-row"><span>Delivery (${esc(selectedCity)})</span><span>${totals.deliveryFee === 0 ? "Free" : fmt(totals.deliveryFee)}</span></div>
            <div class="totals-row grand"><span>Total Payable</span><span>${fmt(totals.total)}</span></div>
            <button class="btn btn-dark btn-block" type="submit">Place Order (${fmt(totals.total)})</button>
            <a class="btn btn-whatsapp btn-block" href="${window.MA_STORE.buildWhatsAppURL(buildCartWhatsAppText(totals))}" target="_blank" rel="noopener">Complete on WhatsApp Instead</a>
            <p style="font-size:.72rem;color:var(--ink-muted);text-align:center;margin:0;">Demo storefront — no real payment is processed.</p>
          </aside>
        </form>
      `;

      const form = root.querySelector("#checkoutForm");
      root.querySelector("#coCitySelect").addEventListener("change", (e) => {
        selectedCity = e.target.value;
        const t = window.MA_STORE.computeCartTotals(selectedCity, selectedSlot);
        root.querySelectorAll(".totals-row")[totals.discount ? 2 : 1].innerHTML = `<span>Delivery (${esc(selectedCity)})</span><span>${t.deliveryFee === 0 ? "Free" : fmt(t.deliveryFee)}</span>`;
        root.querySelector(".totals-row.grand span:last-child").textContent = fmt(t.total);
        form.querySelector('button[type="submit"]').textContent = `Place Order (${fmt(t.total)})`;
      });
      root.querySelector("#coSlotSelect").addEventListener("change", (e) => {
        selectedSlot = e.target.value;
        const t = window.MA_STORE.computeCartTotals(selectedCity, selectedSlot);
        root.querySelectorAll(".totals-row")[totals.discount ? 2 : 1].innerHTML = `<span>Delivery (${esc(selectedCity)})</span><span>${t.deliveryFee === 0 ? "Free" : fmt(t.deliveryFee)}</span>`;
        root.querySelector(".totals-row.grand span:last-child").textContent = fmt(t.total);
        form.querySelector('button[type="submit"]').textContent = `Place Order (${fmt(t.total)})`;
      });
      root.querySelectorAll('input[name="paymentMethod"]').forEach((r) =>
        r.addEventListener("change", () => {
          selectedPayment = r.value;
          const saved = new FormData(form);
          renderForm();
          const f2 = root.querySelector("#checkoutForm");
          ["customerName", "customerPhone", "customerEmail", "recipientName", "recipientPhone", "address", "deliveryDate", "giftMessage"].forEach((k) => {
            if (f2.elements[k] && saved.get(k)) f2.elements[k].value = saved.get(k);
          });
        })
      );

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const finalTotals = window.MA_STORE.computeCartTotals(selectedCity, selectedSlot);
        const order = {
          id: window.MA_STORE.generateOrderId(),
          createdAt: new Date().toISOString(),
          customerName: fd.get("customerName").trim(),
          customerPhone: fd.get("customerPhone").trim(),
          customerEmail: fd.get("customerEmail").trim(),
          recipientName: fd.get("recipientName").trim(),
          recipientPhone: fd.get("recipientPhone").trim(),
          city: fd.get("city"),
          address: fd.get("address").trim(),
          deliveryDate: fd.get("deliveryDate"),
          timeSlot: fd.get("timeSlot"),
          paymentMethod: selectedPayment,
          paymentStatus: selectedPayment === "cod" ? "COD Pending" : "Awaiting Verification",
          transactionRef: fd.get("transactionRef") ? fd.get("transactionRef").trim() : "",
          status: "Order Confirmed",
          giftMessage: fd.get("giftMessage").trim(),
          isAnonymous: fd.get("isAnonymous") === "on",
          subtotal: finalTotals.subtotal,
          discount: finalTotals.discount,
          deliveryFee: finalTotals.deliveryFee,
          total: finalTotals.total,
          items: st.cart.map((c) => ({ ...c })),
        };
        st.orders.unshift(order);
        if (!st.customers.some((c) => c.email.toLowerCase() === order.customerEmail.toLowerCase())) {
          st.customers.unshift({
            id: "CUST-" + Date.now(),
            name: order.customerName,
            email: order.customerEmail,
            phone: order.customerPhone,
            city: order.city,
            joined: new Date().toISOString().slice(0, 10),
            addresses: [],
          });
        }
        st.cart = [];
        st.appliedPromo = null;
        lastOrder = order;
        window.MA_STORE.save();
        syncHeader();
        navigate("confirmation");
      });
    };

    renderForm();
  }

  /* ==================== VIEW: CONFIRMATION ==================== */
  function renderConfirmation() {
    const root = document.getElementById("confirmationRoot");
    const o = lastOrder || S().orders[0];
    if (!o) {
      navigate("home");
      return;
    }
    const waText = `Hello Maison Aurelia Pakistan! I just placed Order ${o.id} for ${fmt(o.total)} (${o.city}, ${o.deliveryDate} - ${o.timeSlot}).`;
    root.innerHTML = `
      <div class="confirmation-card">
        <div class="confirm-icon">✦</div>
        <p class="eyebrow">Order Confirmed</p>
        <h1>Thank You, ${esc(o.customerName)}</h1>
        <p style="color:var(--ink-mid);max-width:520px;margin:0 auto;">Your luxury surprise is now queued with our atelier team for wrapping, freshness verification, and white-glove delivery.</p>
        <div class="order-id-pill">${esc(o.id)}</div>
        <div class="confirm-details">
          <div><strong>Recipient:</strong> ${esc(o.recipientName)} (${esc(o.recipientPhone)})</div>
          <div><strong>Delivery Address:</strong> ${esc(o.address)}, ${esc(o.city)}</div>
          <div><strong>Schedule:</strong> ${esc(o.deliveryDate)} · ${esc(o.timeSlot)}</div>
          <div><strong>Payment:</strong> ${esc(o.paymentMethod.toUpperCase())} (${esc(o.paymentStatus)})</div>
          <div><strong>Total:</strong> <strong>${fmt(o.total)}</strong></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button class="btn btn-dark" id="confTrackBtn" type="button">Track This Order</button>
          <a class="btn btn-whatsapp" href="${window.MA_STORE.buildWhatsAppURL(waText)}" target="_blank" rel="noopener">Confirm on WhatsApp</a>
          <button class="btn btn-outline" id="confPrintBtn" type="button">Print Receipt</button>
          <button class="btn btn-outline" id="confHomeBtn" type="button">Continue Shopping</button>
        </div>
      </div>
    `;
    root.querySelector("#confTrackBtn").addEventListener("click", () => navigate("track", { orderId: o.id }));
    root.querySelector("#confPrintBtn").addEventListener("click", () => window.print());
    root.querySelector("#confHomeBtn").addEventListener("click", () => navigate("home"));
  }

  /* ==================== VIEW: ORDER TRACKING ==================== */
  function renderTrackPage(prefill = "") {
    const st = S();
    const root = document.getElementById("trackRoot");
    const steps = [
      { key: "Order Confirmed", desc: "Received & scheduled" },
      { key: "Curating & Wrapping", desc: "Satin ribbon & card" },
      { key: "Quality & Freshness Check", desc: "Blooms & cake inspected" },
      { key: "Out for Surprise Delivery", desc: "Rider en route" },
      { key: "Delivered", desc: "Surprise completed!" },
    ];

    root.innerHTML = `
      <div class="track-search-card">
        <label class="option-label" for="trackInput">Order ID or Customer Phone</label>
        <div class="track-search-row">
          <input class="form-control" id="trackInput" placeholder="e.g. MA-PK-842105 or 0301-8844210" value="${esc(prefill)}" />
          <button class="btn btn-dark" id="trackSearchBtn" type="button">Track</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;font-size:.74rem;color:var(--ink-muted);">
          <span>Try sample orders:</span>
          ${st.orders.slice(0, 3).map((o) => `<button class="text-btn" type="button" data-sample-oid="${esc(o.id)}">${esc(o.id)}</button>`).join("")}
        </div>
      </div>
      <div id="trackResult"></div>
    `;

    const showResult = (query) => {
      const q = query.trim().toLowerCase();
      const box = root.querySelector("#trackResult");
      if (!q) {
        box.innerHTML = "";
        return;
      }
      const order = st.orders.find(
        (o) =>
          o.id.toLowerCase() === q ||
          (o.customerPhone && o.customerPhone.replace(/\D/g, "").includes(q.replace(/\D/g, "")))
      );
      if (!order) {
        box.innerHTML = `<div class="empty-state" style="max-width:680px;margin:0 auto;"><h3>Order not found</h3><p>Double-check your Order ID or reach our WhatsApp concierge for instant assistance.</p></div>`;
        return;
      }
      const idx = Math.max(
        0,
        steps.findIndex((s) => s.key.toLowerCase() === order.status.toLowerCase())
      );
      box.innerHTML = `
        <div class="track-result-card">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
            <div>
              <p class="eyebrow">Order ${esc(order.id)}</p>
              <h2 style="font-size:2rem;">${esc(order.status)}</h2>
            </div>
            <span class="status-pill status-gold status-dark">${esc(order.deliveryDate)} · ${esc(order.timeSlot)}</span>
          </div>
          <div class="track-timeline">
            ${steps
              .map(
                (s, i) => `
              <div class="track-step ${i < idx ? "done" : i === idx ? "current" : ""}">
                <div class="track-dot">${i < idx ? "✓" : i + 1}</div>
                <strong>${esc(s.key)}</strong>
                <span>${esc(s.desc)}</span>
              </div>`
              )
              .join("")}
          </div>
          <div class="confirm-details">
            <div><strong>Recipient:</strong> ${esc(order.recipientName)} · ${esc(order.city)}</div>
            <div><strong>Address:</strong> ${esc(order.address)}</div>
            <div><strong>Items:</strong> ${order.items.map((it) => `${it.qty}× ${esc(it.name)}`).join(", ")}</div>
            <div><strong>Payment:</strong> ${esc(order.paymentMethod.toUpperCase())} (${esc(order.paymentStatus)}) · <strong>${fmt(order.total)}</strong></div>
          </div>
        </div>
      `;
    };

    root.querySelector("#trackSearchBtn").addEventListener("click", () => showResult(root.querySelector("#trackInput").value));
    root.querySelector("#trackInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") showResult(e.target.value);
    });
    root.querySelectorAll("[data-sample-oid]").forEach((b) =>
      b.addEventListener("click", () => {
        root.querySelector("#trackInput").value = b.dataset.sampleOid;
        showResult(b.dataset.sampleOid);
      })
    );
    if (prefill) showResult(prefill);
  }

  /* ==================== VIEW: CUSTOMER ACCOUNT ==================== */
  function renderAccountPage() {
    const st = S();
    const root = document.getElementById("accountRoot");

    if (!st.currentUser) {
      root.innerHTML = `
        <div class="auth-card">
          <p class="eyebrow" style="text-align:center;">Welcome Back</p>
          <h2 style="font-size:2.2rem;text-align:center;margin-bottom:18px;">Sign In or Create Account</h2>
          <form id="customerLoginForm" style="display:grid;gap:12px;">
            <div class="form-field"><label>Full Name</label><input class="form-control" name="name" placeholder="Ayesha Malik" required /></div>
            <div class="form-field"><label>Email Address</label><input class="form-control" type="email" name="email" value="ayesha.malik@example.pk" required /></div>
            <div class="form-field"><label>Phone / WhatsApp</label><input class="form-control" name="phone" value="0301-8844210" required /></div>
            <div class="form-field">
              <label>Default City</label>
              <select class="form-control" name="city">
                ${st.settings.deliveryZones.map((z) => `<option value="${esc(z.city)}">${esc(z.city)}</option>`).join("")}
              </select>
            </div>
            <button class="btn btn-dark btn-block" type="submit">Continue to My Account</button>
          </form>
          <div style="text-align:center;margin-top:14px;">
            <button class="text-btn" type="button" id="demoCustomerBtn">Quick Demo Login as Ayesha Malik</button>
          </div>
        </div>
      `;
      const login = (u) => {
        st.currentUser = u;
        if (!st.customers.some((c) => c.email.toLowerCase() === u.email.toLowerCase())) {
          st.customers.unshift({ id: "CUST-" + Date.now(), ...u, joined: new Date().toISOString().slice(0, 10), addresses: [] });
        }
        window.MA_STORE.save();
        toast(`Welcome, ${u.name}!`);
        renderAccountPage();
      };
      root.querySelector("#customerLoginForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        login({ name: fd.get("name").trim(), email: fd.get("email").trim(), phone: fd.get("phone").trim(), city: fd.get("city") });
      });
      root.querySelector("#demoCustomerBtn").addEventListener("click", () => {
        const c = st.customers[0];
        login({ name: c.name, email: c.email, phone: c.phone, city: c.city });
      });
      return;
    }

    const u = st.currentUser;
    const myOrders = st.orders.filter((o) => o.customerEmail.toLowerCase() === u.email.toLowerCase());
    const myBookings = st.bookings.filter((b) => b.email.toLowerCase() === u.email.toLowerCase());

    root.innerHTML = `
      <div class="account-layout">
        <aside class="account-nav">
          <div style="padding:10px 14px 14px;border-bottom:1px solid var(--border);margin-bottom:6px;">
            <strong style="display:block;font-family:var(--font-display);font-size:1.35rem;">${esc(u.name)}</strong>
            <span style="font-size:.76rem;color:var(--ink-muted);">${esc(u.email)} · ${esc(u.city)}</span>
          </div>
          <button type="button" class="${accountTab === "orders" ? "active" : ""}" data-acct-tab="orders">My Orders (${myOrders.length})</button>
          <button type="button" class="${accountTab === "bookings" ? "active" : ""}" data-acct-tab="bookings">Event Bookings (${myBookings.length})</button>
          <button type="button" class="${accountTab === "saved" ? "active" : ""}" data-acct-tab="saved">Saved Custom Surprises (${st.savedSurprises.length})</button>
          <button type="button" class="${accountTab === "wishlist" ? "active" : ""}" data-acct-tab="wishlist">Wishlist (${st.wishlist.length})</button>
          <button type="button" id="acctLogoutBtn" style="color:var(--danger);margin-top:8px;">Sign Out</button>
        </aside>
        <div class="cart-card" id="acctContent"></div>
      </div>
    `;

    root.querySelectorAll("[data-acct-tab]").forEach((b) =>
      b.addEventListener("click", () => {
        accountTab = b.dataset.acctTab;
        renderAccountPage();
      })
    );
    root.querySelector("#acctLogoutBtn").addEventListener("click", () => {
      st.currentUser = null;
      window.MA_STORE.save();
      renderAccountPage();
    });

    const content = root.querySelector("#acctContent");
    if (accountTab === "orders") {
      content.innerHTML = myOrders.length
        ? `<h3 style="font-size:1.7rem;margin-bottom:14px;">Order History</h3>` +
          myOrders
            .map(
              (o) => `
          <div style="border:1px solid var(--border);border-radius:var(--radius-md);padding:16px;margin-bottom:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
            <div>
              <strong>${esc(o.id)}</strong> · <span class="status-pill status-blush">${esc(o.status)}</span>
              <div style="font-size:.8rem;color:var(--ink-muted);margin-top:4px;">${esc(o.deliveryDate)} · ${esc(o.city)} · ${fmt(o.total)}</div>
            </div>
            <button class="btn btn-outline btn-sm" type="button" data-acct-track="${esc(o.id)}">Track</button>
          </div>`
            )
            .join("")
        : `<p style="color:var(--ink-muted);">No orders yet under ${esc(u.email)}.</p><button class="btn btn-dark btn-sm" id="acctShopNow" type="button">Explore Gifts</button>`;
      content.querySelectorAll("[data-acct-track]").forEach((b) =>
        b.addEventListener("click", () => navigate("track", { orderId: b.dataset.acctTrack }))
      );
      if (content.querySelector("#acctShopNow")) content.querySelector("#acctShopNow").addEventListener("click", () => navigate("shop"));
    } else if (accountTab === "bookings") {
      content.innerHTML = myBookings.length
        ? `<h3 style="font-size:1.7rem;margin-bottom:14px;">Event Decoration Bookings</h3>` +
          myBookings
            .map(
              (b) => `
          <div style="border:1px solid var(--border);border-radius:var(--radius-md);padding:16px;margin-bottom:12px;">
            <strong>${esc(b.serviceName)} (${esc(b.tierName)})</strong> · <span class="status-pill status-amber">${esc(b.status)}</span>
            <div style="font-size:.8rem;color:var(--ink-muted);margin-top:4px;">${esc(b.eventDate)} at ${esc(b.eventTime)} · ${esc(b.city)} · ${fmt(b.price)}</div>
          </div>`
            )
            .join("")
        : `<p style="color:var(--ink-muted);">No decoration bookings found for this email yet.</p>`;
    } else if (accountTab === "saved") {
      content.innerHTML = st.savedSurprises.length
        ? `<h3 style="font-size:1.7rem;margin-bottom:14px;">Saved Custom Designs</h3>` +
          st.savedSurprises
            .map(
              (s) => `
          <div style="border:1px solid var(--border);border-radius:var(--radius-md);padding:14px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
            <div><strong>${esc(s.occasion)}</strong> · ${esc(s.theme)}<div style="font-size:.78rem;color:var(--ink-muted);">${s.itemsCount} items · Scheduled ${esc(s.date)}</div></div>
            <strong>${fmt(s.total)}</strong>
          </div>`
            )
            .join("")
        : `<p style="color:var(--ink-muted);">Design a surprise package in our builder and save it here for later.</p>`;
    } else {
      navigate("wishlist");
    }
  }

  /* ==================== GLOBAL BINDINGS ==================== */
  document.addEventListener("DOMContentLoaded", () => {
    // Route buttons across header/footer/CTA
    document.querySelectorAll("[data-route]").forEach((btn) =>
      btn.addEventListener("click", () => {
        navigate(btn.dataset.route, {
          category: btn.dataset.category !== undefined ? btn.dataset.category : "all",
        });
      })
    );

    // Header scroll shadow
    window.addEventListener("scroll", () => {
      document.getElementById("siteHeader").classList.toggle("scrolled", window.scrollY > 12);
    });

    // Mobile Menu
    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      const m = document.getElementById("mobileNav");
      m.hidden = !m.hidden;
    });

    // Search Panel
    const sp = document.getElementById("searchPanel");
    const si = document.getElementById("searchInput");
    const sr = document.getElementById("searchResultsPreview");
    document.getElementById("searchToggleBtn").addEventListener("click", () => {
      sp.hidden = !sp.hidden;
      if (!sp.hidden) si.focus();
    });
    document.getElementById("searchCloseBtn").addEventListener("click", () => (sp.hidden = true));
    si.addEventListener("input", () => {
      const q = si.value.trim().toLowerCase();
      if (!q) {
        sr.innerHTML = "";
        return;
      }
      const hits = S().products
        .filter((p) => p.name.toLowerCase().includes(q) || p.type.toLowerCase().includes(q))
        .slice(0, 6);
      sr.innerHTML = hits
        .map(
          (p) => `
        <button class="search-hit" type="button" data-shit="${esc(p.id)}">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" />
          <div><strong>${esc(p.name)}</strong><span>${fmt(p.price)}</span></div>
        </button>`
        )
        .join("");
      sr.querySelectorAll("[data-shit]").forEach((b) =>
        b.addEventListener("click", () => navigate("product", { id: b.dataset.shit }))
      );
    });

    // Shop filters
    document.getElementById("shopTypeFilter").addEventListener("change", (e) => {
      shopState.type = e.target.value;
      renderShop();
    });
    document.getElementById("shopSortSelect").addEventListener("change", (e) => {
      shopState.sort = e.target.value;
      renderShop();
    });
    document.getElementById("shopSearchInput").addEventListener("input", (e) => {
      shopState.search = e.target.value;
      renderShop();
    });
    const resetFilters = () => {
      shopState = { category: "all", type: "all", sort: "featured", search: "" };
      renderShop();
    };
    document.getElementById("shopClearFiltersBtn").addEventListener("click", resetFilters);
    document.getElementById("shopResetBtn").addEventListener("click", resetFilters);

    // Cart drawer
    document.getElementById("openCartBtn").addEventListener("click", openCartDrawer);
    document.getElementById("closeCartBtn").addEventListener("click", closeCartDrawer);
    document.getElementById("cartBackdrop").addEventListener("click", closeCartDrawer);

    // Modal close
    document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
    document.getElementById("modalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "modalBackdrop") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeCartDrawer();
        sp.hidden = true;
      }
    });

    // Newsletter
    document.getElementById("newsletterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("newsletterEmail").value.trim();
      const st = S();
      if (!st.newsletterSubscribers.includes(email)) st.newsletterSubscribers.push(email);
      window.MA_STORE.save();
      const msg = document.getElementById("newsletterMsg");
      msg.textContent = "Welcome to the Private List! Use code WELCOME500 for PKR 500 off.";
      msg.hidden = false;
      e.target.reset();
    });

    syncHeader();
    renderHome();
  });
})();
