/* ==========================================================================
   MAISON AURELIA PAKISTAN — Full Executive Admin Dashboard Module
   Manages Products, Categories, Builder Options, Event Bookings, Orders,
   Delivery Schedules & Charges, Customers, Payments & WhatsApp Settings
   ========================================================================== */

window.MA_ADMIN = (function () {
  const S = () => window.MA_STORE.getState();
  const fmt = (n) => window.MA_STORE.formatPKR(n);
  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  let activeTab = "overview";
  let editingProductId = null;

  function statusBadge(status) {
    const s = String(status || "").toLowerCase();
    if (s.includes("delivered") || s.includes("completed") || s.includes("verified") || s.includes("confirmed"))
      return `<span class="status-pill status-green">${esc(status)}</span>`;
    if (s.includes("out for") || s.includes("scheduled"))
      return `<span class="status-pill status-dark">${esc(status)}</span>`;
    if (s.includes("cancel")) return `<span class="status-pill status-red">${esc(status)}</span>`;
    if (s.includes("curat") || s.includes("quality"))
      return `<span class="status-pill status-blush">${esc(status)}</span>`;
    return `<span class="status-pill status-amber">${esc(status)}</span>`;
  }

  function renderAdmin(root, helpers) {
    const st = S();
    if (!st.isAdminLoggedIn) {
      root.innerHTML = `
        <div class="container section">
          <div class="auth-card" style="text-align:center;">
            <p class="eyebrow">Executive Access</p>
            <h1 style="font-size:2.4rem;margin-bottom:8px;">Admin Dashboard</h1>
            <p style="font-size:0.86rem;color:var(--ink-muted);margin-bottom:22px;">
              Manage products, prices, images, categories, custom surprise packages, event bookings, delivery schedules, customers, orders &amp; Pakistan payment settings.
            </p>
            <form id="adminLoginForm" style="display:grid;gap:12px;text-align:left;">
              <div class="form-field">
                <label>Admin Email</label>
                <input class="form-control" type="email" id="adminEmail" value="admin@maisonaurelia.pk" required />
              </div>
              <div class="form-field">
                <label>Passcode</label>
                <input class="form-control" type="password" id="adminPass" value="aurelia2026" required />
              </div>
              <button class="btn btn-dark btn-block" type="submit">Enter Dashboard</button>
              <p style="text-align:center;font-size:0.74rem;color:var(--ink-muted);margin:4px 0 0;">
                Demo credentials pre-filled: <code>admin@maisonaurelia.pk</code> / <code>aurelia2026</code>
              </p>
            </form>
          </div>
        </div>
      `;
      root.querySelector("#adminLoginForm").addEventListener("submit", (e) => {
        e.preventDefault();
        st.isAdminLoggedIn = true;
        window.MA_STORE.save();
        helpers.toast("Welcome to Maison Aurelia Admin");
        renderAdmin(root, helpers);
      });
      return;
    }

    const totalRevenue =
      st.orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0) +
      st.bookings.filter((b) => b.status !== "Cancelled").reduce((sum, b) => sum + (Number(b.price) || 0), 0);
    const pendingOrders = st.orders.filter((o) => o.status !== "Delivered" && o.status !== "Cancelled").length;
    const lowStock = st.products.filter((p) => Number(p.stock) <= 10).length;

    root.innerHTML = `
      <div class="admin-shell">
        <aside class="admin-sidebar">
          <div class="admin-brand">
            <strong>MAISON AURELIA</strong>
            <span>Executive Control · PK</span>
          </div>
          ${[
            ["overview", "Overview & Analytics", ""],
            ["products", "Products & Prices", st.products.length],
            ["categories", "Categories", st.categories.length],
            ["builder", "Custom Package Options", ""],
            ["orders", "Orders", st.orders.length],
            ["bookings", "Event Bookings", st.bookings.length],
            ["delivery", "Delivery & Charges", st.settings.deliveryZones.length],
            ["customers", "Customers", st.customers.length],
            ["settings", "Payments & WhatsApp", ""],
          ]
            .map(
              ([id, label, count]) => `
            <button class="admin-tab ${activeTab === id ? "active" : ""}" data-admin-tab="${id}" type="button">
              <span>${label}</span>
              ${count !== "" ? `<span style="opacity:.75;font-size:.7rem;">${count}</span>` : ""}
            </button>`
            )
            .join("")}
          <div style="margin-top:auto;padding-top:18px;border-top:1px solid rgba(255,255,255,0.1);display:grid;gap:6px;">
            <button class="admin-tab" id="adminBackToStore" type="button">← Back to Storefront</button>
            <button class="admin-tab" id="adminResetDemo" type="button" style="color:#f0c4ca;">↺ Reset Demo Data</button>
            <button class="admin-tab" id="adminLogout" type="button">Sign Out</button>
          </div>
        </aside>

        <div class="admin-main" id="adminContent"></div>
      </div>
    `;

    root.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.adminTab;
        renderAdmin(root, helpers);
      });
    });
    root.querySelector("#adminBackToStore").addEventListener("click", () => helpers.navigate("home"));
    root.querySelector("#adminResetDemo").addEventListener("click", () => {
      if (confirm("Reset all products, orders, bookings, and settings back to default demo data?")) {
        window.MA_STORE.resetAll();
        S().isAdminLoggedIn = true;
        window.MA_STORE.save();
        helpers.toast("Demo data restored.");
        renderAdmin(root, helpers);
      }
    });
    root.querySelector("#adminLogout").addEventListener("click", () => {
      st.isAdminLoggedIn = false;
      window.MA_STORE.save();
      renderAdmin(root, helpers);
    });

    const content = root.querySelector("#adminContent");
    if (activeTab === "overview") renderOverview(content, st, { totalRevenue, pendingOrders, lowStock }, helpers, root);
    else if (activeTab === "products") renderProducts(content, st, helpers, root);
    else if (activeTab === "categories") renderCategories(content, st, helpers, root);
    else if (activeTab === "builder") renderBuilderTab(content, st, helpers, root);
    else if (activeTab === "orders") renderOrders(content, st, helpers, root);
    else if (activeTab === "bookings") renderBookings(content, st, helpers, root);
    else if (activeTab === "delivery") renderDelivery(content, st, helpers, root);
    else if (activeTab === "customers") renderCustomers(content, st, helpers);
    else if (activeTab === "settings") renderSettings(content, st, helpers, root);
  }

  function renderOverview(el, st, metrics, helpers, root) {
    const bars = [
      ["Mon", 58],
      ["Tue", 74],
      ["Wed", 63],
      ["Thu", 88],
      ["Fri", 96],
      ["Sat", 100],
      ["Sun", 82],
    ];
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Executive Summary</p>
          <h1>Store Performance</h1>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-gold btn-sm" id="ovAddProduct">+ Add Product</button>
          <button class="btn btn-dark btn-sm" id="ovViewOrders">Manage Orders</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span>Gross Revenue (PKR)</span>
          <strong>${fmt(metrics.totalRevenue)}</strong>
          <small>Orders + Confirmed Event Decor</small>
        </div>
        <div class="kpi-card">
          <span>Active Gift Orders</span>
          <strong>${metrics.pendingOrders}</strong>
          <small>${st.orders.length} total orders recorded</small>
        </div>
        <div class="kpi-card">
          <span>Event Decor Bookings</span>
          <strong>${st.bookings.length}</strong>
          <small>Across Lahore, Karachi &amp; Islamabad</small>
        </div>
        <div class="kpi-card">
          <span>Catalog &amp; Low Stock</span>
          <strong>${st.products.length} items</strong>
          <small style="color:${metrics.lowStock ? "var(--warning)" : "var(--success)"};">${metrics.lowStock} items ≤ 10 in stock</small>
        </div>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.5rem;margin-bottom:4px;">Weekly Revenue Velocity (PKR)</h3>
        <p style="font-size:0.78rem;color:var(--ink-muted);margin:0;">Estimated gifting &amp; surprise booking trend over the past 7 days.</p>
        <div class="revenue-bars">
          ${bars
            .map(
              ([day, pct]) => `
            <div class="bar-col">
              <div class="bar-fill" style="height:${pct}%"></div>
              <span>${day}</span>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.5rem;margin-bottom:14px;">Recent Orders</h3>
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr><th>Order ID</th><th>Customer</th><th>City &amp; Slot</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${st.orders
                .slice(0, 5)
                .map(
                  (o) => `
                <tr>
                  <td><strong>${esc(o.id)}</strong></td>
                  <td>${esc(o.customerName)}<br><small style="color:var(--ink-muted);">${esc(o.customerPhone)}</small></td>
                  <td>${esc(o.city)}<br><small style="color:var(--ink-muted);">${esc(o.deliveryDate)}</small></td>
                  <td><strong>${fmt(o.total)}</strong></td>
                  <td>${statusBadge(o.status)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelector("#ovAddProduct").addEventListener("click", () => {
      activeTab = "products";
      editingProductId = "new";
      renderAdmin(root, helpers);
    });
    el.querySelector("#ovViewOrders").addEventListener("click", () => {
      activeTab = "orders";
      renderAdmin(root, helpers);
    });
  }

  function renderProducts(el, st, helpers, root) {
    const editing =
      editingProductId === "new"
        ? {
            id: "",
            sku: "MA-NEW-" + Math.floor(100 + Math.random() * 899),
            name: "",
            category: st.categories[0]?.id || "birthday-surprises",
            extraCategories: [],
            type: "Gift Baskets",
            price: 9500,
            compareAt: "",
            stock: 15,
            rating: 5.0,
            reviews: 12,
            badge: "New",
            featured: true,
            image: "images/prod-royal-hamper.jpg",
            variants: ["Standard Edition", "Deluxe Ribbon Edition"],
            description: "",
            includes: ["Complimentary satin wrapping", "Handwritten calligraphy card"],
          }
        : st.products.find((p) => p.id === editingProductId);

    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Catalog Management</p>
          <h1>Products, Prices &amp; Images</h1>
        </div>
        <button class="btn btn-gold btn-sm" id="addProdBtn">+ New Product</button>
      </div>

      ${
        editing
          ? `
        <div class="admin-panel" style="border-color:var(--gold);">
          <h3 style="font-size:1.55rem;margin-bottom:14px;">${editingProductId === "new" ? "Add New Gift Product" : "Edit Product: " + esc(editing.name)}</h3>
          <form id="productEditorForm" class="form-grid-2">
            <div class="form-field">
              <label>Product Title</label>
              <input class="form-control" name="name" value="${esc(editing.name)}" required />
            </div>
            <div class="form-field">
              <label>SKU</label>
              <input class="form-control" name="sku" value="${esc(editing.sku)}" required />
            </div>
            <div class="form-field">
              <label>Main Category</label>
              <select class="form-control" name="category">
                ${st.categories.map((c) => `<option value="${esc(c.id)}" ${c.id === editing.category ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label>Product Type</label>
              <input class="form-control" name="type" value="${esc(editing.type)}" required />
            </div>
            <div class="form-field">
              <label>Price (PKR)</label>
              <input class="form-control" type="number" name="price" value="${esc(editing.price)}" min="100" required />
            </div>
            <div class="form-field">
              <label>Stock Quantity</label>
              <input class="form-control" type="number" name="stock" value="${esc(editing.stock)}" min="0" required />
            </div>
            <div class="form-field">
              <label>Image Path or URL</label>
              <input class="form-control" name="image" id="prodImageInput" value="${esc(editing.image)}" required />
            </div>
            <div class="form-field">
              <label>Or Upload Local Image</label>
              <input class="form-control" type="file" id="prodImageFile" accept="image/*" />
            </div>
            <div class="form-field">
              <label>Badge Label</label>
              <input class="form-control" name="badge" value="${esc(editing.badge || "")}" placeholder="Best Seller / New" />
            </div>
            <div class="form-field">
              <label>Variants (comma separated)</label>
              <input class="form-control" name="variants" value="${esc((editing.variants || []).join(", "))}" />
            </div>
            <div class="form-field span-2">
              <label>Description</label>
              <textarea class="form-control" name="description" rows="2">${esc(editing.description)}</textarea>
            </div>
            <div class="form-field span-2" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
              <label style="display:flex;align-items:center;gap:6px;text-transform:none;letter-spacing:0;font-size:.84rem;">
                <input type="checkbox" name="featured" ${editing.featured ? "checked" : ""} /> Featured on Homepage
              </label>
              <div style="margin-left:auto;display:flex;gap:8px;">
                <button class="btn btn-outline btn-sm" type="button" id="cancelProdEdit">Cancel</button>
                <button class="btn btn-dark btn-sm" type="submit">Save Product</button>
              </div>
            </div>
          </form>
        </div>`
          : ""
      }

      <div class="admin-panel">
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr><th>Photo</th><th>Product</th><th>Category</th><th>Price (PKR)</th><th>Stock</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${st.products
                .map((p) => {
                  const cat = st.categories.find((c) => c.id === p.category);
                  return `
                  <tr>
                    <td><img class="admin-thumb" src="${esc(p.image)}" alt="${esc(p.name)}" /></td>
                    <td><strong>${esc(p.name)}</strong><br><small style="color:var(--ink-muted);">${esc(p.sku)} · ${esc(p.type)}</small></td>
                    <td>${esc(cat ? cat.name : p.category)}</td>
                    <td><strong>${fmt(p.price)}</strong></td>
                    <td>${p.stock <= 10 ? `<span class="status-pill status-amber">${p.stock} left</span>` : p.stock}</td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-outline btn-sm" data-edit-prod="${esc(p.id)}" type="button">Edit</button>
                      <button class="btn btn-danger-outline btn-sm" data-del-prod="${esc(p.id)}" type="button">Delete</button>
                    </td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    el.querySelector("#addProdBtn").addEventListener("click", () => {
      editingProductId = "new";
      renderAdmin(root, helpers);
    });
    if (el.querySelector("#cancelProdEdit")) {
      el.querySelector("#cancelProdEdit").addEventListener("click", () => {
        editingProductId = null;
        renderAdmin(root, helpers);
      });
    }
    const fileInput = el.querySelector("#prodImageFile");
    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          el.querySelector("#prodImageInput").value = reader.result;
          helpers.toast("Image uploaded to form.");
        };
        reader.readAsDataURL(file);
      });
    }
    const form = el.querySelector("#productEditorForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const obj = {
          id: editingProductId === "new" ? "prod-" + Date.now() : editingProductId,
          sku: fd.get("sku").trim(),
          name: fd.get("name").trim(),
          category: fd.get("category"),
          extraCategories: editing.extraCategories || [],
          type: fd.get("type").trim(),
          price: Number(fd.get("price")) || 0,
          compareAt: editing.compareAt || null,
          stock: Number(fd.get("stock")) || 0,
          rating: editing.rating || 5.0,
          reviews: editing.reviews || 1,
          badge: fd.get("badge").trim(),
          featured: fd.get("featured") === "on",
          image: fd.get("image").trim(),
          variants: fd
            .get("variants")
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
          description: fd.get("description").trim(),
          includes: editing.includes || ["Complimentary satin wrapping", "Calligraphy card"],
        };
        if (editingProductId === "new") st.products.unshift(obj);
        else {
          const idx = st.products.findIndex((p) => p.id === editingProductId);
          if (idx >= 0) st.products[idx] = obj;
        }
        editingProductId = null;
        window.MA_STORE.save();
        helpers.toast("Product saved & storefront updated.");
        renderAdmin(root, helpers);
      });
    }
    el.querySelectorAll("[data-edit-prod]").forEach((btn) =>
      btn.addEventListener("click", () => {
        editingProductId = btn.dataset.editProd;
        renderAdmin(root, helpers);
      })
    );
    el.querySelectorAll("[data-del-prod]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (!confirm("Delete this product permanently?")) return;
        st.products = st.products.filter((p) => p.id !== btn.dataset.delProd);
        window.MA_STORE.save();
        helpers.toast("Product removed.");
        renderAdmin(root, helpers);
      })
    );
  }

  function renderCategories(el, st, helpers, root) {
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Occasion Taxonomy</p>
          <h1>Categories (${st.categories.length})</h1>
        </div>
      </div>
      <div class="admin-panel">
        <h3 style="font-size:1.45rem;margin-bottom:12px;">Add New Category</h3>
        <form id="addCatForm" class="form-grid-2">
          <div class="form-field"><label>Name</label><input class="form-control" name="name" placeholder="Eid Luxury Hampers" required /></div>
          <div class="form-field"><label>Short Tag</label><input class="form-control" name="short" placeholder="Eid Gifts" required /></div>
          <div class="form-field"><label>Tagline</label><input class="form-control" name="tagline" placeholder="Crescent hampers & sweets" required /></div>
          <div class="form-field"><label>Image Path / URL</label><input class="form-control" name="image" value="images/prod-royal-hamper.jpg" required /></div>
          <div class="form-field span-2"><button class="btn btn-gold btn-sm" type="submit">+ Add Category</button></div>
        </form>
      </div>
      <div class="admin-panel">
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Image</th><th>Category</th><th>Tagline</th><th>Products</th><th>Action</th></tr></thead>
            <tbody>
              ${st.categories
                .map((c) => {
                  const count = st.products.filter(
                    (p) => p.category === c.id || (p.extraCategories || []).includes(c.id)
                  ).length;
                  return `
                  <tr>
                    <td><img class="admin-thumb" src="${esc(c.image)}" alt="${esc(c.name)}" /></td>
                    <td><strong>${esc(c.name)}</strong><br><small style="color:var(--ink-muted);">${esc(c.id)}</small></td>
                    <td>${esc(c.tagline)}</td>
                    <td>${count} gifts</td>
                    <td><button class="btn btn-danger-outline btn-sm" data-del-cat="${esc(c.id)}" type="button">Delete</button></td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelector("#addCatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = fd.get("name").trim();
      st.categories.push({
        id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name,
        short: fd.get("short").trim(),
        tagline: fd.get("tagline").trim(),
        image: fd.get("image").trim(),
        badge: "New",
      });
      window.MA_STORE.save();
      helpers.toast("Category added.");
      renderAdmin(root, helpers);
    });
    el.querySelectorAll("[data-del-cat]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (st.categories.length <= 1) return;
        st.categories = st.categories.filter((c) => c.id !== btn.dataset.delCat);
        window.MA_STORE.save();
        helpers.toast("Category removed.");
        renderAdmin(root, helpers);
      })
    );
  }

  function renderBuilderTab(el, st, helpers, root) {
    const groups = [
      ["balloonsAndFlowers", "Balloons & Flowers Add-ons"],
      ["cakesAndChocolates", "Cakes & Chocolates Add-ons"],
      ["giftsAndFashion", "Gifts, Perfume, Watch & Fashion Add-ons"],
      ["baskets", "Keepsake Gift Baskets & Boxes"],
    ];
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Build Your Own Surprise Studio</p>
          <h1>Customized Package Options</h1>
        </div>
      </div>
      <div class="admin-panel">
        <h3 style="font-size:1.45rem;margin-bottom:12px;">Add Option to Surprise Builder</h3>
        <form id="addBuilderItemForm" class="form-grid-2">
          <div class="form-field">
            <label>Builder Section</label>
            <select class="form-control" name="group">
              ${groups.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}
            </select>
          </div>
          <div class="form-field"><label>Item Name</label><input class="form-control" name="name" placeholder="Luxury Oud Candle Trio" required /></div>
          <div class="form-field"><label>Price (PKR)</label><input class="form-control" type="number" name="price" value="6500" min="0" required /></div>
          <div class="form-field"><label>Image Path</label><input class="form-control" name="image" value="images/prod-perfume.jpg" required /></div>
          <div class="form-field span-2"><button class="btn btn-gold btn-sm" type="submit">+ Add Builder Option</button></div>
        </form>
      </div>
      ${groups
        .map(
          ([key, label]) => `
        <div class="admin-panel">
          <h3 style="font-size:1.35rem;margin-bottom:10px;">${label}</h3>
          <div class="table-scroll">
            <table class="admin-table">
              <thead><tr><th>Name</th><th>Price (PKR)</th><th>Action</th></tr></thead>
              <tbody>
                ${st.builderOptions[key]
                  .map(
                    (it) => `
                  <tr>
                    <td><strong>${esc(it.name)}</strong></td>
                    <td><input class="form-control" style="width:130px;padding:6px 10px;" type="number" value="${it.price}" data-bprice-group="${key}" data-bprice-id="${esc(it.id)}" /></td>
                    <td><button class="btn btn-danger-outline btn-sm" data-bdel-group="${key}" data-bdel-id="${esc(it.id)}" type="button">Remove</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>`
        )
        .join("")}
    `;
    el.querySelector("#addBuilderItemForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const grp = fd.get("group");
      st.builderOptions[grp].push({
        id: "opt-" + Date.now(),
        name: fd.get("name").trim(),
        price: Number(fd.get("price")) || 0,
        image: fd.get("image").trim(),
      });
      window.MA_STORE.save();
      helpers.toast("Builder option added.");
      renderAdmin(root, helpers);
    });
    el.querySelectorAll("[data-bprice-id]").forEach((inp) =>
      inp.addEventListener("change", () => {
        const list = st.builderOptions[inp.dataset.bpriceGroup];
        const found = list.find((i) => i.id === inp.dataset.bpriceId);
        if (found) {
          found.price = Number(inp.value) || 0;
          window.MA_STORE.save();
          helpers.toast("Option price updated.");
        }
      })
    );
    el.querySelectorAll("[data-bdel-id]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const grp = btn.dataset.bdelGroup;
        st.builderOptions[grp] = st.builderOptions[grp].filter((i) => i.id !== btn.dataset.bdelId);
        window.MA_STORE.save();
        helpers.toast("Option removed.");
        renderAdmin(root, helpers);
      })
    );
  }

  function renderOrders(el, st, helpers, root) {
    const statuses = [
      "Order Confirmed",
      "Curating & Wrapping",
      "Quality & Freshness Check",
      "Out for Surprise Delivery",
      "Delivered",
      "Cancelled",
    ];
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Order Fulfillment</p>
          <h1>Orders (${st.orders.length})</h1>
        </div>
      </div>
      <div class="admin-panel">
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr><th>Order ID</th><th>Customer / Recipient</th><th>Items</th><th>Delivery</th><th>Payment</th><th>Total</th><th>Live Status</th><th></th></tr>
            </thead>
            <tbody>
              ${st.orders
                .map(
                  (o) => `
                <tr>
                  <td><strong>${esc(o.id)}</strong><br><small style="color:var(--ink-muted);">${new Date(o.createdAt).toLocaleDateString("en-PK")}</small></td>
                  <td>
                    <strong>${esc(o.customerName)}</strong><br>
                    <small style="color:var(--ink-muted);">To: ${esc(o.recipientName || o.customerName)} (${esc(o.city)})</small>
                  </td>
                  <td style="max-width:220px;">
                    ${o.items.map((it) => `<div style="font-size:.76rem;">${it.qty}× ${esc(it.name)}</div>`).join("")}
                    ${o.giftMessage ? `<small style="color:var(--gold-deep);font-style:italic;">“${esc(o.giftMessage.slice(0, 48))}...”</small>` : ""}
                  </td>
                  <td>${esc(o.deliveryDate)}<br><small style="color:var(--ink-muted);">${esc(o.timeSlot)}</small></td>
                  <td>${esc(o.paymentMethod.toUpperCase())}<br><small>${esc(o.paymentStatus)}</small></td>
                  <td><strong>${fmt(o.total)}</strong></td>
                  <td>
                    <select class="form-control" style="padding:6px 8px;font-size:.74rem;min-width:165px;" data-order-status="${esc(o.id)}">
                      ${statuses.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                  </td>
                  <td><button class="btn btn-danger-outline btn-sm" data-del-order="${esc(o.id)}" type="button">×</button></td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelectorAll("[data-order-status]").forEach((sel) =>
      sel.addEventListener("change", () => {
        const order = st.orders.find((o) => o.id === sel.dataset.orderStatus);
        if (order) {
          order.status = sel.value;
          window.MA_STORE.save();
          helpers.toast(`Order ${order.id} updated → ${sel.value}`);
        }
      })
    );
    el.querySelectorAll("[data-del-order]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (!confirm("Delete this order record?")) return;
        st.orders = st.orders.filter((o) => o.id !== btn.dataset.delOrder);
        window.MA_STORE.save();
        renderAdmin(root, helpers);
      })
    );
  }

  function renderBookings(el, st, helpers, root) {
    const statuses = ["Pending Review", "Confirmed", "Setup Scheduled", "Completed", "Cancelled"];
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Styling &amp; Installations</p>
          <h1>Event Decoration Bookings (${st.bookings.length})</h1>
        </div>
      </div>
      <div class="admin-panel">
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr><th>Booking ID</th><th>Event &amp; Tier</th><th>Client</th><th>Venue &amp; Date</th><th>Amount</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${st.bookings
                .map(
                  (b) => `
                <tr>
                  <td><strong>${esc(b.id)}</strong></td>
                  <td><strong>${esc(b.serviceName)}</strong><br><small style="color:var(--gold-deep);">${esc(b.tierName)} · ${esc(b.theme)}</small></td>
                  <td>${esc(b.customerName)}<br><small style="color:var(--ink-muted);">${esc(b.phone)}</small></td>
                  <td>${esc(b.city)} — ${esc(b.venueAddress)}<br><small style="color:var(--ink-muted);">${esc(b.eventDate)} at ${esc(b.eventTime)}</small></td>
                  <td><strong>${fmt(b.price)}</strong></td>
                  <td>
                    <select class="form-control" style="padding:6px 8px;font-size:.74rem;" data-book-status="${esc(b.id)}">
                      ${statuses.map((s) => `<option value="${s}" ${b.status === s ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                  </td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelectorAll("[data-book-status]").forEach((sel) =>
      sel.addEventListener("change", () => {
        const b = st.bookings.find((x) => x.id === sel.dataset.bookStatus);
        if (b) {
          b.status = sel.value;
          window.MA_STORE.save();
          helpers.toast(`Booking ${b.id} → ${sel.value}`);
        }
      })
    );
  }

  function renderDelivery(el, st, helpers, root) {
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Logistics &amp; Pricing</p>
          <h1>Delivery Schedules &amp; Pakistan Charges</h1>
        </div>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.45rem;margin-bottom:12px;">Global Delivery Rules (PKR)</h3>
        <form id="deliveryGlobalForm" class="form-grid-2">
          <div class="form-field">
            <label>Free Delivery Threshold (PKR)</label>
            <input class="form-control" type="number" name="freeThreshold" value="${st.settings.freeDeliveryThreshold}" />
          </div>
          <div class="form-field">
            <label>Midnight 12 AM Surprise Surcharge (PKR)</label>
            <input class="form-control" type="number" name="midnightFee" value="${st.settings.midnightSurcharge}" />
          </div>
          <div class="form-field span-2">
            <button class="btn btn-dark btn-sm" type="submit">Save Rules</button>
          </div>
        </form>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.45rem;margin-bottom:12px;">Editable City Delivery Charges</h3>
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>City</th><th>Delivery Fee (PKR)</th><th>ETA</th><th>Same-Day</th><th>Midnight</th></tr></thead>
            <tbody>
              ${st.settings.deliveryZones
                .map(
                  (z, idx) => `
                <tr>
                  <td><strong>${esc(z.city)}</strong></td>
                  <td><input class="form-control" style="width:120px;padding:6px 10px;" type="number" value="${z.fee}" data-zone-fee="${idx}" /></td>
                  <td>${esc(z.eta)}</td>
                  <td>${z.sameDay ? "Yes" : "Next Day"}</td>
                  <td>${z.midnight ? "Available" : "—"}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.45rem;margin-bottom:12px;">Upcoming Scheduled Deliveries</h3>
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Date &amp; Slot</th><th>Type</th><th>ID</th><th>City</th><th>Status</th></tr></thead>
            <tbody>
              ${st.orders
                .map(
                  (o) => `
                <tr>
                  <td><strong>${esc(o.deliveryDate)}</strong> · ${esc(o.timeSlot)}</td>
                  <td>Gift Order</td>
                  <td>${esc(o.id)}</td>
                  <td>${esc(o.city)}</td>
                  <td>${statusBadge(o.status)}</td>
                </tr>`
                )
                .join("")}
              ${st.bookings
                .map(
                  (b) => `
                <tr>
                  <td><strong>${esc(b.eventDate)}</strong> · ${esc(b.eventTime)}</td>
                  <td>Event Decor</td>
                  <td>${esc(b.id)}</td>
                  <td>${esc(b.city)}</td>
                  <td>${statusBadge(b.status)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelector("#deliveryGlobalForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      st.settings.freeDeliveryThreshold = Number(fd.get("freeThreshold")) || 0;
      st.settings.midnightSurcharge = Number(fd.get("midnightFee")) || 0;
      window.MA_STORE.save();
      helpers.toast("Delivery rules updated.");
    });
    el.querySelectorAll("[data-zone-fee]").forEach((inp) =>
      inp.addEventListener("change", () => {
        st.settings.deliveryZones[Number(inp.dataset.zoneFee)].fee = Number(inp.value) || 0;
        window.MA_STORE.save();
        helpers.toast("City delivery charge saved.");
      })
    );
  }

  function renderCustomers(el, st) {
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Client Directory</p>
          <h1>Customers (${st.customers.length})</h1>
        </div>
      </div>
      <div class="admin-panel">
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Customer</th><th>Email &amp; Phone</th><th>City</th><th>Orders</th><th>WhatsApp</th></tr></thead>
            <tbody>
              ${st.customers
                .map((c) => {
                  const ordersCount = st.orders.filter(
                    (o) => o.customerEmail === c.email || o.customerPhone === c.phone
                  ).length;
                  const wa = window.MA_STORE.buildWhatsAppURL(`Hello ${c.name}, greetings from Maison Aurelia Pakistan concierge!`);
                  return `
                  <tr>
                    <td><strong>${esc(c.name)}</strong><br><small style="color:var(--ink-muted);">Since ${esc(c.joined || "2026")}</small></td>
                    <td>${esc(c.email)}<br><small>${esc(c.phone)}</small></td>
                    <td>${esc(c.city)}</td>
                    <td>${ordersCount}</td>
                    <td><a class="btn btn-whatsapp btn-sm" href="${wa}" target="_blank" rel="noopener">Message</a></td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSettings(el, st, helpers, root) {
    const p = st.settings.payments;
    el.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <p class="eyebrow">Pakistan Market Configuration</p>
          <h1>Payments, WhatsApp &amp; Store Settings</h1>
        </div>
      </div>
      <form id="settingsForm" class="admin-panel" style="display:grid;gap:18px;">
        <div class="form-grid-2">
          <div class="form-field">
            <label>Store Announcement Banner</label>
            <input class="form-control" name="announcement" value="${esc(st.settings.announcement)}" />
          </div>
          <div class="form-field">
            <label>WhatsApp Support Number (digits w/ 92)</label>
            <input class="form-control" name="whatsappNumber" value="${esc(st.settings.whatsappNumber)}" />
          </div>
          <div class="form-field">
            <label>JazzCash Account Number</label>
            <input class="form-control" name="jcNumber" value="${esc(p.jazzcash.accountNumber)}" />
          </div>
          <div class="form-field">
            <label>JazzCash Till ID</label>
            <input class="form-control" name="jcTill" value="${esc(p.jazzcash.tillId || "")}" />
          </div>
          <div class="form-field">
            <label>EasyPaisa Account Number</label>
            <input class="form-control" name="epNumber" value="${esc(p.easypaisa.accountNumber)}" />
          </div>
          <div class="form-field">
            <label>Bank Name</label>
            <input class="form-control" name="bankName" value="${esc(p.bank.bankName)}" />
          </div>
          <div class="form-field span-2">
            <label>Bank IBAN</label>
            <input class="form-control" name="bankIban" value="${esc(p.bank.iban)}" />
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:18px;padding-top:10px;border-top:1px solid var(--border);">
          ${[
            ["codEnabled", "Enable Cash on Delivery", p.cod.enabled],
            ["jcEnabled", "Enable JazzCash", p.jazzcash.enabled],
            ["epEnabled", "Enable EasyPaisa", p.easypaisa.enabled],
            ["bankEnabled", "Enable Bank Transfer", p.bank.enabled],
            ["cardEnabled", "Enable Card Gateway", p.card.enabled],
          ]
            .map(
              ([name, label, checked]) => `
            <label style="display:flex;align-items:center;gap:6px;font-size:.84rem;">
              <input type="checkbox" name="${name}" ${checked ? "checked" : ""} /> ${label}
            </label>`
            )
            .join("")}
        </div>
        <div>
          <button class="btn btn-dark" type="submit">Save All Payment &amp; Store Settings</button>
        </div>
      </form>
    `;
    el.querySelector("#settingsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      st.settings.announcement = fd.get("announcement").trim();
      st.settings.whatsappNumber = fd.get("whatsappNumber").replace(/[^\d]/g, "");
      p.jazzcash.accountNumber = fd.get("jcNumber").trim();
      p.jazzcash.tillId = fd.get("jcTill").trim();
      p.easypaisa.accountNumber = fd.get("epNumber").trim();
      p.bank.bankName = fd.get("bankName").trim();
      p.bank.iban = fd.get("bankIban").trim();
      p.cod.enabled = fd.get("codEnabled") === "on";
      p.jazzcash.enabled = fd.get("jcEnabled") === "on";
      p.easypaisa.enabled = fd.get("epEnabled") === "on";
      p.bank.enabled = fd.get("bankEnabled") === "on";
      p.card.enabled = fd.get("cardEnabled") === "on";
      window.MA_STORE.save();
      helpers.syncHeader();
      helpers.toast("Payment & WhatsApp settings saved.");
      renderAdmin(root, helpers);
    });
  }

  return { render: renderAdmin };
})();
