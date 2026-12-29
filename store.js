/* ==========================================================================
   MAISON AURELIA PAKISTAN — LocalStorage State & Persistence Engine
   ========================================================================== */

(function () {
  const STORAGE_KEY = "maison_aurelia_pk_state_v1";

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    const d = window.MA_DEFAULT_DATA;
    return {
      settings: clone(d.settings),
      categories: clone(d.categories),
      products: clone(d.products),
      decorationServices: clone(d.decorationServices),
      builderOptions: clone(d.builderOptions),
      testimonials: clone(d.testimonials),
      orders: clone(d.seedOrders),
      bookings: clone(d.seedBookings),
      customers: clone(d.seedCustomers),
      cart: [],
      wishlist: ["satin-blush-50-roses", "lumiere-pearl-jewelry-set"],
      appliedPromo: null,
      currentUser: null, // { id, name, email, phone, city, isAdmin? }
      isAdminLoggedIn: false,
      savedSurprises: [],
      newsletterSubscribers: [],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      const base = createInitialState();
      return {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
          payments: {
            ...base.settings.payments,
            ...((parsed.settings && parsed.settings.payments) || {}),
          },
        },
      };
    } catch (e) {
      console.warn("Could not read localStorage, resetting state:", e);
      return createInitialState();
    }
  }

  let state = loadState();
  const listeners = new Set();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Could not save state:", e);
    }
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (err) {
        console.error(err);
      }
    });
  }

  window.MA_STORE = {
    getState: () => state,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    save: saveState,
    resetAll: () => {
      state = createInitialState();
      saveState();
      return state;
    },
    formatPKR: (amount) => {
      const num = Number(amount) || 0;
      return "PKR " + num.toLocaleString("en-PK");
    },
    getCityDeliveryFee: (city, subtotal, timeSlot = "") => {
      const s = state.settings;
      const zone = s.deliveryZones.find((z) => z.city === city) || s.deliveryZones[s.deliveryZones.length - 1];
      let fee = subtotal >= s.freeDeliveryThreshold && subtotal > 0 ? 0 : zone ? zone.fee : 650;
      if (timeSlot && timeSlot.toLowerCase().includes("midnight")) {
        fee += Number(s.midnightSurcharge) || 0;
      }
      return fee;
    },
    computeCartTotals: (city = "Lahore", timeSlot = "") => {
      const subtotal = state.cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
      let discount = 0;
      if (state.appliedPromo) {
        const promo = state.settings.promoCodes.find(
          (p) => p.code.toUpperCase() === state.appliedPromo.toUpperCase() && p.active
        );
        if (promo) {
          discount =
            promo.type === "percent"
              ? Math.round((subtotal * promo.value) / 100)
              : Math.min(subtotal, Number(promo.value));
        }
      }
      const deliveryFee =
        state.cart.length === 0 ? 0 : window.MA_STORE.getCityDeliveryFee(city, subtotal, timeSlot);
      const total = Math.max(0, subtotal - discount + deliveryFee);
      return { subtotal, discount, deliveryFee, total };
    },
    buildWhatsAppURL: (message) => {
      const num = String(state.settings.whatsappNumber || "923001234567").replace(/[^\d]/g, "");
      return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
    },
    generateOrderId: () => "MA-PK-" + Math.floor(100000 + Math.random() * 899999),
    generateBookingId: () => "EV-PK-" + Math.floor(1000 + Math.random() * 8999),
  };
})();
