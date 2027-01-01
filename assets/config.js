window.KROXELIA_CONFIG = {
  SUPABASE_URL: "https://vggyehljyrmetqcazjdz.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_xtvUXWc5CRf7MR7amF-1Iw_SAkZsSnB",
  STORAGE_BUCKET: "product-images"
};

window.KROXELIA_RULES = {
  LV_MIN_FLOOR_50_PLUS: 45,

  hasValue(value) {
    return value !== null && value !== undefined && String(value).trim() !== "";
  },

  normalizeCategory(category = "") {
    return String(category).trim().toLowerCase();
  },

  normalizeColorKey(color = "") {
    return String(color || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
  },

  isPerfume(productOrCategory) {
    if (
      productOrCategory &&
      typeof productOrCategory === "object" &&
      typeof productOrCategory.isPerfume === "boolean"
    ) {
      return productOrCategory.isPerfume;
    }
    const rules = window.KROXELIA_RULES;
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : productOrCategory?.category || productOrCategory?.categoryName || "";
    const cat = rules.normalizeCategory(raw);
    return (
      cat.includes("perfume") ||
      cat.includes("fragancia") ||
      cat.includes("multimarca") ||
      cat.includes("louis vuitton")
    );
  },

  isLouisVuitton(productOrCategory) {
    const rules = window.KROXELIA_RULES;
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : `${productOrCategory?.brand || ""} ${productOrCategory?.category || ""} ${productOrCategory?.name || ""}`;
    return rules.normalizeCategory(raw).includes("louis vuitton");
  },

  getCategoryKind(productOrCategory) {
    const rules = window.KROXELIA_RULES;
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : productOrCategory?.category || productOrCategory?.categoryName || "";
    const cat = rules.normalizeCategory(raw);

    if (rules.isPerfume(cat)) return "perfume";
    if (cat.includes("bolsa") || cat.includes("bag") || cat.includes("cartera")) return "bag";
    if (cat.includes("lente") || cat.includes("gafa") || cat.includes("sunglass")) return "glasses";
    if (cat.includes("ropa") || cat.includes("prenda") || cat.includes("apparel") || cat.includes("playera")) return "clothing";
    return "other";
  },

  getCategoryDisplayLabel(productOrCategory) {
    const rules = window.KROXELIA_RULES;
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : productOrCategory?.category || productOrCategory?.categoryName || "";
    const kind = rules.getCategoryKind(raw);
    const labels = {
      perfume: "perfumes",
      bag: "bolsas",
      clothing: "ropa",
      glasses: "lentes"
    };
    if (labels[kind]) return labels[kind];
    const clean = String(raw || "otros").trim().toLowerCase();
    return clean || "otros";
  },

  resolveColorImageUrl(product = {}, color = "", fallbackUrl = "") {
    const rules = window.KROXELIA_RULES || {};
    const hasVal =
      typeof rules.hasValue === "function"
        ? rules.hasValue.bind(rules)
        : v => v !== null && v !== undefined && String(v).trim() !== "";
    const normColor =
      typeof rules.normalizeColorKey === "function"
        ? rules.normalizeColorKey.bind(rules)
        : c =>
            String(c || "")
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .trim()
              .toLowerCase();

    const primary =
      product?.primary_image_url ||
      product?.image ||
      fallbackUrl ||
      "";
    const map = product?.color_images || product?.colorImages;
    if (!color || !map || typeof map !== "object") return primary;

    const key = normColor(color);
    if (hasVal(map[key])) return map[key];

    const foundEntry = Object.entries(map).find(
      ([k, val]) => normColor(k) === key && hasVal(val)
    );
    return (foundEntry && foundEntry[1]) || primary;
  },

  getConditionalFields(product = {}) {
    const rules = window.KROXELIA_RULES;
    const kind = rules.getCategoryKind(product);
    const fields = [];
    const add = (key, label, value) => {
      if (rules.hasValue(value)) {
        fields.push({ key, label, value: String(value).trim() });
      }
    };

    if (kind === "perfume") {
      add("brand", "Marca", product.brand);
      add("sku", "Código", product.sku);
      if (rules.hasValue(product.ml)) {
        add("ml", "Presentación", `${String(product.ml).trim()} ml`);
      }
      add("gender", "Estilo", product.gender);
      return fields;
    }

    add("brand", "Marca", product.brand);
    add("sku", "Código", product.sku);

    if (kind === "bag") {
      add("dimensions", "Medidas", product.dimensions);
      return fields;
    }

    if (kind === "glasses") {
      return fields;
    }

    if (kind === "clothing") {
      add("sizes", "Talla", product.sizes);
      add("colors", "Colores disponibles", product.colors);
      return fields;
    }

    add("dimensions", "Medidas", product.dimensions);
    add("sizes", "Talla", product.sizes);
    add("colors", "Colores disponibles", product.colors);
    return fields;
  }
};

window.KroxeliaPricing = {
  getWholesaleTierPrice(combinedPerfumeQty, isLv = false, fallbackPrice = 0) {
    const qty = Number(combinedPerfumeQty || 0);
    let unitPrice = Number(fallbackPrice || 0);

    if (qty >= 50) unitPrice = 45;
    else if (qty >= 25) unitPrice = 50;
    else if (qty >= 11) unitPrice = 55;
    else if (qty >= 5) unitPrice = 60;

    if (isLv && qty >= 50) {
      unitPrice = Math.max(unitPrice, window.KROXELIA_RULES.LV_MIN_FLOOR_50_PLUS);
    }
    return unitPrice;
  },

  getPerfumeShippingByQty(perfumeQty) {
    const qty = Number(perfumeQty || 0);
    if (qty <= 0) return 0;
    if (qty >= 30) return 0;
    if (qty >= 11) return 45;
    if (qty >= 5) return 25;
    return 15;
  },

  calculateCartTotals(items = [], options = {}) {
    const rules = window.KROXELIA_RULES;
    const list = Array.isArray(items) ? items : [];

    let combinedPerfumeQty = 0;
    let nonPerfumeSubtotal = 0;
    let nonPerfumeQty = 0;

    for (const item of list) {
      const qty = Math.max(0, Number(item?.qty || item?.quantity || 0));
      const basePrice = Number(item?.price ?? item?.unitPrice ?? item?.unit_price ?? 0);
      if (qty === 0) continue;

      if (rules.isPerfume(item)) {
        combinedPerfumeQty += qty;
      } else {
        nonPerfumeQty += qty;
        nonPerfumeSubtotal += basePrice * qty;
      }
    }

    let perfumeSubtotal = 0;
    for (const item of list) {
      const qty = Math.max(0, Number(item?.qty || item?.quantity || 0));
      const basePrice = Number(item?.price ?? item?.unitPrice ?? item?.unit_price ?? 0);
      if (qty === 0 || !rules.isPerfume(item)) continue;

      const useCombinedWholesale =
        options.applyCombinedWholesale !== false && combinedPerfumeQty >= 5;
      const unitPrice = useCombinedWholesale
        ? this.getWholesaleTierPrice(
            combinedPerfumeQty,
            rules.isLouisVuitton(item),
            basePrice
          )
        : basePrice;

      perfumeSubtotal += unitPrice * qty;
    }

    const perfumeShipping =
      typeof options.perfumeShippingFn === "function"
        ? Number(options.perfumeShippingFn(combinedPerfumeQty, perfumeSubtotal) || 0)
        : this.getPerfumeShippingByQty(combinedPerfumeQty);

    return {
      perfumeQty: combinedPerfumeQty,
      perfumeUnits: combinedPerfumeQty,
      perfumeSubtotal,
      perfumeShipping,
      nonPerfumeQty,
      nonPerfumeSubtotal,
      subtotal: perfumeSubtotal + nonPerfumeSubtotal,
      grandTotal: perfumeSubtotal + perfumeShipping + nonPerfumeSubtotal
    };
  },

  calculateCategoryBreakdown(items = [], options = {}) {
    const rules = window.KROXELIA_RULES;
    const list = Array.isArray(items) ? items : [];

    let perfumeQty = 0;
    let perfumeSubtotal = 0;
    const nonPerfumeBuckets = new Map();

    for (const item of list) {
      const qty = Math.max(0, Number(item?.qty || item?.quantity || 0));
      if (qty === 0) continue;
      const price = Number(item?.price ?? item?.unitPrice ?? item?.unit_price ?? 0);
      const lineTotal = price * qty;

      if (rules.isPerfume(item)) {
        perfumeQty += qty;
        perfumeSubtotal += lineTotal;
      } else {
        const label = rules.getCategoryDisplayLabel(item);
        const key = rules.normalizeCategory(label);
        const prev = nonPerfumeBuckets.get(key) || {
          key,
          label,
          category: label,
          qty: 0,
          units: 0,
          subtotal: 0
        };
        prev.qty += qty;
        prev.units += qty;
        prev.subtotal += lineTotal;
        nonPerfumeBuckets.set(key, prev);
      }
    }

    const lines = [];
    if (perfumeQty > 0) {
      lines.push({
        key: "perfume",
        label: "perfumes",
        category: "perfumes",
        title: "Subtotal perfumes",
        qty: perfumeQty,
        units: perfumeQty,
        subtotal: perfumeSubtotal
      });
    }

    let nonPerfumeQty = 0;
    let nonPerfumeSubtotal = 0;
    for (const bucket of nonPerfumeBuckets.values()) {
      nonPerfumeQty += bucket.qty;
      nonPerfumeSubtotal += bucket.subtotal;
      lines.push({
        key: bucket.key,
        label: bucket.label,
        category: bucket.label,
        title: `Subtotal ${bucket.label}`,
        qty: bucket.qty,
        units: bucket.qty,
        subtotal: bucket.subtotal
      });
    }

    const generalSubtotal = perfumeSubtotal + nonPerfumeSubtotal;
    const perfumeShipping =
      typeof options.perfumeShippingFn === "function"
        ? Number(options.perfumeShippingFn(perfumeQty, perfumeSubtotal) || 0)
        : this.getPerfumeShippingByQty(perfumeQty);

    return {
      perfumeQty,
      perfumeUnits: perfumeQty,
      perfumeSubtotal,
      perfumeShipping,
      nonPerfumeQty,
      nonPerfumeSubtotal,
      lines,
      categories: lines,
      generalSubtotal,
      subtotal: generalSubtotal,
      grandTotal: generalSubtotal + perfumeShipping
    };
  }
};
