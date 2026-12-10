import { SellerSettlementEngine } from "../src/settlementEngine.js";
import { AiDemandForecaster } from "../src/demandForecaster.js";

describe("Assessment 11: Analytics, Seller Settlement Ledger & AI Demand Forecasting", () => {
  test("1. Main success path: reconciles sales & returns into seller payout statement and forecasts SKU reorder needs", () => {
    const settlement = new SellerSettlementEngine();
    settlement.recordEntry({
      entryId: "LED-01",
      sellerId: "SEL-01",
      orderId: "ORD-101",
      type: "ORDER_SALE",
      grossAmount: 200.0,
      commissionRate: 0.1
    });
    settlement.recordEntry({
      entryId: "LED-02",
      sellerId: "SEL-01",
      orderId: "ORD-102",
      type: "RETURN_REFUND",
      grossAmount: 50.0,
      commissionRate: 0.1
    });

    // Net gross = 150.00, commission = 15.00, net payable = 135.00
    const stmt = settlement.generateSellerStatement({
      sellerId: "SEL-01",
      caller: { id: "SEL-01", role: "seller" }
    });
    expect(stmt.grossSales).toBe(150.0);
    expect(stmt.totalCommission).toBe(15.0);
    expect(stmt.netPayable).toBe(135.0);
    expect(stmt.payoutEligible).toBe(true);

    const forecaster = new AiDemandForecaster({ defaultLeadTimeDays: 5, safetyStockDays: 3 });
    const forecast = forecaster.forecastSkuDemand({
      sku: "TECH-ANC-BLK",
      sellerId: "SEL-01",
      currentStock: 10,
      dailySalesHistory: [2, 3, 4, 5],
      caller: { id: "SEL-01", role: "seller" }
    });
    expect(forecast.strategy).toBe("weighted_moving_average");
    expect(forecast.fallbackUsed).toBe(false);
    expect(forecast.stockoutRisk).toBe("HIGH");
    expect(forecast.recommendedReorderQty).toBeGreaterThan(0);
  });

  test("2. Invalid input handling: rejects negative sales history or invalid ledger entries", () => {
    const settlement = new SellerSettlementEngine();
    expect(() =>
      settlement.recordEntry({
        entryId: "BAD",
        sellerId: "SEL-01",
        orderId: "ORD-1",
        type: "ORDER_SALE",
        grossAmount: -100,
        commissionRate: 0.1
      })
    ).toThrow(/Validation error/i);

    const forecaster = new AiDemandForecaster();
    expect(() =>
      forecaster.forecastSkuDemand({
        sku: "TECH-ANC-BLK",
        sellerId: "SEL-01",
        currentStock: 10,
        dailySalesHistory: [3, -2, 4],
        caller: { id: "SEL-01", role: "seller" }
      })
    ).toThrow(/Validation error/i);
  });

  test("3. Authorization boundary: blocks cross-seller access to settlement statements and demand forecasts", () => {
    const settlement = new SellerSettlementEngine();
    expect(() =>
      settlement.generateSellerStatement({
        sellerId: "SEL-01",
        caller: { id: "SEL-02", role: "seller" }
      })
    ).toThrow(/Forbidden/i);

    const forecaster = new AiDemandForecaster();
    expect(() =>
      forecaster.forecastSkuDemand({
        sku: "TECH-ANC-BLK",
        sellerId: "SEL-01",
        currentStock: 12,
        dailySalesHistory: [1, 2, 3],
        caller: { id: "SEL-02", role: "seller" }
      })
    ).toThrow(/Forbidden/i);
  });

  test("4. Failure / cold-start path: falls back safely to baseline forecast when sales history is insufficient", () => {
    const forecaster = new AiDemandForecaster({ defaultLeadTimeDays: 5 });
    const coldStart = forecaster.forecastSkuDemand({
      sku: "NEW-SKU-01",
      sellerId: "SEL-01",
      currentStock: 6,
      dailySalesHistory: [3], // Fewer than 3 days of history
      caller: { id: "SEL-01", role: "seller" }
    });
    expect(coldStart.strategy).toBe("cold_start_baseline");
    expect(coldStart.fallbackUsed).toBe(true);
    expect(coldStart.stockoutRisk).toBe("HIGH");
    expect(coldStart.recommendedReorderQty).toBe(20);
  });
});