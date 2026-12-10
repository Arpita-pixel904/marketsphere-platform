import { ReverseLogisticsEngine } from "../src/rmaEngine.js";

describe("Assessment 13: Returns, Refunds, Reverse Logistics & AI Dispute Triage", () => {
  test("1. Main success path: schedules reverse pickup, completes warehouse QC, and releases refund with restock", () => {
    const engine = new ReverseLogisticsEngine({ maxReturnWindowDays: 14 });
    engine.registerDeliveredOrder({ orderId: "ORD-701", buyerId: "USR-01", sellerId: "SEL-01" });

    const rma = engine.createReturnRequest(
      {
        rmaId: "RMA-701",
        orderId: "ORD-701",
        buyerId: "USR-01",
        sellerId: "SEL-01",
        sku: "HOME-DSK-CHR",
        category: "Home & Office",
        amount: 59.0,
        daysSinceDelivery: 4,
        reasonCode: "NO_LONGER_NEEDED",
        buyerPriorReturnsCount: 0
      },
      { caller: { id: "USR-01", role: "customer" } }
    );

    expect(rma.status).toBe("PICKUP_SCHEDULED");
    expect(rma.pickupTrackingId).toMatch(/^RMA-PKP-/);

    const inspected = engine.completeWarehouseInspection({
      rmaId: "RMA-701",
      passedQc: true,
      inspector: { id: "SEL-01", role: "seller" }
    });

    expect(inspected.status).toBe("REFUND_APPROVED");
    expect(inspected.refundReleased).toBe(true);
    expect(inspected.restocked).toBe(true);
  });

  test("2. Invalid input & policy handling: rejects expired return windows and non-returnable categories", () => {
    const engine = new ReverseLogisticsEngine({ maxReturnWindowDays: 14 });
    engine.registerDeliveredOrder({ orderId: "ORD-702", buyerId: "USR-01", sellerId: "SEL-01" });

    expect(() =>
      engine.createReturnRequest(
        {
          rmaId: "RMA-EXP",
          orderId: "ORD-702",
          buyerId: "USR-01",
          sellerId: "SEL-01",
          sku: "TECH-ANC-BLK",
          category: "Electronics",
          amount: 149.99,
          daysSinceDelivery: 21,
          reasonCode: "DEFECTIVE_ITEM"
        },
        { caller: { id: "USR-01", role: "customer" } }
      )
    ).toThrow(/Return window of 14 days has expired/i);

    expect(() =>
      engine.createReturnRequest(
        {
          rmaId: "RMA-HYG",
          orderId: "ORD-702",
          buyerId: "USR-01",
          sellerId: "SEL-01",
          sku: "HYG-001",
          category: "Personal Hygiene",
          amount: 25.0,
          daysSinceDelivery: 2,
          reasonCode: "NO_LONGER_NEEDED"
        },
        { caller: { id: "USR-01", role: "customer" } }
      )
    ).toThrow(/non-returnable/i);
  });

  test("3. Authorization boundary: prevents cross-buyer RMA filing and cross-seller warehouse QC sign-off", () => {
    const engine = new ReverseLogisticsEngine();
    engine.registerDeliveredOrder({ orderId: "ORD-703", buyerId: "USR-01", sellerId: "SEL-01" });

    expect(() =>
      engine.createReturnRequest(
        {
          rmaId: "RMA-UNAUTH",
          orderId: "ORD-703",
          buyerId: "USR-99",
          sellerId: "SEL-01",
          sku: "TECH-ANC-BLK",
          category: "Electronics",
          amount: 149.99,
          daysSinceDelivery: 3,
          reasonCode: "DEFECTIVE_ITEM"
        },
        { caller: { id: "USR-99", role: "customer" } }
      )
    ).toThrow(/Buyer does not own this delivered order/i);

    engine.createReturnRequest(
      {
        rmaId: "RMA-703",
        orderId: "ORD-703",
        buyerId: "USR-01",
        sellerId: "SEL-01",
        sku: "TECH-ANC-BLK",
        category: "Electronics",
        amount: 149.99,
        daysSinceDelivery: 3,
        reasonCode: "DEFECTIVE_ITEM"
      },
      { caller: { id: "USR-01", role: "customer" } }
    );

    expect(() =>
      engine.completeWarehouseInspection({
        rmaId: "RMA-703",
        passedQc: true,
        inspector: { id: "SEL-02", role: "seller" }
      })
    ).toThrow(/Forbidden: Seller cannot inspect another vendor's RMA/i);
  });

  test("4. Failure / fallback path: enforces mandatory warehouse inspection when AI triage times out", () => {
    const engine = new ReverseLogisticsEngine();
    engine.registerDeliveredOrder({ orderId: "ORD-704", buyerId: "USR-01", sellerId: "SEL-01" });

    const rma = engine.createReturnRequest(
      {
        rmaId: "RMA-FB-01",
        orderId: "ORD-704",
        buyerId: "USR-01",
        sellerId: "SEL-01",
        sku: "ACC-HUB-GRY",
        category: "Accessories",
        amount: 35.0,
        daysSinceDelivery: 1,
        reasonCode: "DAMAGED_IN_TRANSIT",
        buyerPriorReturnsCount: 0
      },
      { caller: { id: "USR-01", role: "customer" }, simulateModelTimeout: true }
    );

    // Even though amount <= $50 normally fast-tracks, timeout forces physical QC inspection
    expect(rma.triage.fallbackUsed).toBe(true);
    expect(rma.triage.route).toBe("WAREHOUSE_INSPECTION");
    expect(rma.status).toBe("PICKUP_SCHEDULED");
    expect(rma.refundReleased).toBe(false);
  });
});