export class AiDemandForecaster {
  constructor({ defaultLeadTimeDays = 5, safetyStockDays = 3 } = {}) {
    this.defaultLeadTimeDays = defaultLeadTimeDays;
    this.safetyStockDays = safetyStockDays;
  }

  forecastSkuDemand({
    sku,
    sellerId,
    currentStock,
    dailySalesHistory = [],
    leadTimeDays = this.defaultLeadTimeDays,
    caller
  }) {
    if (!caller || !caller.role || !caller.id) {
      throw new Error("Unauthorized: Caller context is required");
    }
    if (caller.role !== "admin" && (caller.role !== "seller" || caller.id !== sellerId)) {
      throw new Error("Forbidden: Seller cannot access another vendor's demand forecast");
    }
    if (!sku || typeof currentStock !== "number" || currentStock < 0) {
      throw new Error("Validation error: Valid sku and non-negative currentStock are required");
    }
    if (dailySalesHistory.some((d) => typeof d !== "number" || d < 0)) {
      throw new Error("Validation error: Daily sales values must be non-negative numbers");
    }

    // Cold-start fallback when fewer than 3 days of historical sales exist
    if (dailySalesHistory.length < 3) {
      const baselineDailyUnits = 2.0;
      const daysOfCover = Number((currentStock / baselineDailyUnits).toFixed(1));
      return {
        sku,
        sellerId,
        strategy: "cold_start_baseline",
        fallbackUsed: true,
        predictedDailyUnits: baselineDailyUnits,
        daysOfCover,
        stockoutRisk: daysOfCover < leadTimeDays ? "HIGH" : "LOW",
        recommendedReorderQty: daysOfCover < leadTimeDays ? 20 : 0
      };
    }

    // Weighted moving average giving higher weight to recent days
    let weightedSum = 0;
    let totalWeight = 0;
    dailySalesHistory.forEach((units, idx) => {
      const weight = idx + 1;
      weightedSum += units * weight;
      totalWeight += weight;
    });

    const predictedDailyUnits = Number((weightedSum / totalWeight).toFixed(2));
    const daysOfCover =
      predictedDailyUnits === 0
        ? 999
        : Number((currentStock / predictedDailyUnits).toFixed(1));

    const reorderPoint = Math.ceil(predictedDailyUnits * (leadTimeDays + this.safetyStockDays));
    const stockoutRisk =
      daysOfCover < leadTimeDays ? "HIGH" : currentStock <= reorderPoint ? "MEDIUM" : "LOW";
    const recommendedReorderQty =
      currentStock <= reorderPoint ? Math.max(0, reorderPoint * 2 - currentStock) : 0;

    return {
      sku,
      sellerId,
      strategy: "weighted_moving_average",
      fallbackUsed: false,
      predictedDailyUnits,
      daysOfCover,
      stockoutRisk,
      recommendedReorderQty
    };
  }
}