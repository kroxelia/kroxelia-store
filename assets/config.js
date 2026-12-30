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

  isPerfume(productOrCategory) {
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : productOrCategory?.category || "";
    const cat = this.normalizeCategory(raw);
    return (
      cat.includes("perfume") ||
      cat.includes("fragancia") ||
      cat.includes("multimarca") ||
      cat.includes("louis vuitton")
    );
  },

  isLouisVuitton(productOrCategory) {
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : `${productOrCategory?.brand || ""} ${productOrCategory?.category || ""} ${productOrCategory?.name || ""}`;
    return this.normalizeCategory(raw).includes("louis vuitton");
  },

  getCategoryKind(productOrCategory) {
    const raw =
      typeof productOrCategory === "string"
        ? productOrCategory
        : productOrCategory?.category || "";
    const cat = this.normalizeCategory(raw);

    if (this.isPerfume(cat)) return "perfume";
    if (cat.includes("bolsa") || cat.includes("bag") || cat.includes("cartera")) return "bag";
    if (cat.includes("lente") || cat.includes("gafa") || cat.includes("sunglass")) return "glasses";
    if (cat.includes("ropa") || cat.includes("prenda") || cat.includes("apparel")) return "clothing";
    return "other";
  },

  getConditionalFields(product = {}) {
    const kind = this.getCategoryKind(product);
    const fields = [];
    const add = (key, label, value) => {
      if (this.hasValue(value)) {
        fields.push({ key, label, value: String(value).trim() });
      }
    };

    if (kind === "perfume") {
      add("brand", "Marca", product.brand);
      add("sku", "Código", product.sku);
      if (this.hasValue(product.ml)) {
        add("ml", "Presentación", `${String(product.ml).trim()} ml`);
      }
      add("gender", "Estilo", product.gender);
      return fields;
    }

    // Productos no-perfume: nunca se incluyen género ni ml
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
      const basePrice = Number(item?.price ?? item?.unit_price ?? 0);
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
      const basePrice = Number(item?.price ?? item?.unit_price ?? 0);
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
      perfumeSubtotal,
      perfumeShipping,
      nonPerfumeQty,
      nonPerfumeSubtotal,
      grandTotal: perfumeSubtotal + perfumeShipping + nonPerfumeSubtotal
    };
  }
};
