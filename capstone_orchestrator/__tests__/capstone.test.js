import { MultiVendorOrderSaga } from "../src/sagaOrchestrator.js";
import { CapstoneOrderConcierge } from "../src/capstoneConcierge.js";

describe("Assessment 10: Multi-Vendor Saga Orchestration & Capstone End-to-End Integration", () => {
  test("1. Main success path: splits multi-vendor checkout into per-seller sub-orders and serves scoped AI concierge status", () => {
    const saga = new MultiVendorOrderSaga({
      "TECH-ANC-BLK": 10,
      "HOME-DSK-CHR": 8
    });

    const order = saga.executeCheckoutSaga({
      idempotencyKey: "CAP-IDEMP-01",
      buyerId: "USR-01",
      postalCode: "411045",
      items: [
        { sku: "TECH-ANC-BLK", sellerId: "SEL-01", quantity: 2, unitPrice: 149.99 },
        { sku: "HOME-DSK-CHR", sellerId: "SEL-02", quantity: 1, unitPrice: 59.0 }
      ]
    });

    expect(order.status).toBe("CONFIRMED");
    expect(order.totalAmount).toBe(358.98);
    expect(order.subOrders).toHaveLength(2);
    expect(saga.getStock("TECH-ANC-BLK")).toBe(8);
    expect(saga.getStock("HOME-DSK-CHR")).toBe(7);

    const concierge = new CapstoneOrderConcierge(saga);
    const sellerView = concierge.queryOrderStatus({
      orderId: order.orderId,
      caller: { id: "SEL-01", role: "seller" }
    });
    expect(sellerView.visibleSubOrders).toHaveLength(1);
    expect(sellerView.visibleSubOrders[0].sellerId).toBe("SEL-01");
  });

  test("2. Invalid input handling: rejects empty carts or invalid postal codes before mutating inventory", () => {
    const saga = new MultiVendorOrderSaga({ "TECH-ANC-BLK": 10 });
    expect(() =>
      saga.executeCheckoutSaga({
        idempotencyKey: "BAD-SAGA-1",
        buyerId: "USR-01",
        postalCode: "123",
        items: []
      })
    ).toThrow(/Validation error/i);
    expect(saga.getStock("TECH-ANC-BLK")).toBe(10);
  });

  test("3. Authorization boundary: prevents cross-buyer and unrelated-seller access in Capstone Concierge", () => {
    const saga = new MultiVendorOrderSaga({ "TECH-ANC-BLK": 5 });
    const order = saga.executeCheckoutSaga({
      idempotencyKey: "CAP-IDEMP-02",
      buyerId: "USR-01",
      postalCode: "411001",
      items: [{ sku: "TECH-ANC-BLK", sellerId: "SEL-01", quantity: 1, unitPrice: 149.99 }]
    });

    const concierge = new CapstoneOrderConcierge(saga);
    expect(() =>
      concierge.queryOrderStatus({
        orderId: order.orderId,
        caller: { id: "USR-99", role: "customer" }
      })
    ).toThrow(/Forbidden/i);

    expect(() =>
      concierge.queryOrderStatus({
        orderId: order.orderId,
        caller: { id: "SEL-02", role: "seller" }
      })
    ).toThrow(/Forbidden/i);
  });

  test("4. Failure & compensation path: rolls back reserved inventory when payment or shipping fails", () => {
    const saga = new MultiVendorOrderSaga({
      "TECH-ANC-BLK": 6,
      "HOME-DSK-CHR": 4
    });

    const rolledBack = saga.executeCheckoutSaga({
      idempotencyKey: "CAP-FAIL-01",
      buyerId: "USR-02",
      postalCode: "411045",
      items: [
        { sku: "TECH-ANC-BLK", sellerId: "SEL-01", quantity: 3, unitPrice: 149.99 },
        { sku: "HOME-DSK-CHR", sellerId: "SEL-02", quantity: 2, unitPrice: 59.0 }
      ],
      simulatePaymentFailure: true
    });

    expect(rolledBack.status).toBe("ROLLED_BACK");
    expect(rolledBack.failureReason).toMatch(/inventory reservations released/i);
    // Stock is fully restored via compensating transaction
    expect(saga.getStock("TECH-ANC-BLK")).toBe(6);
    expect(saga.getStock("HOME-DSK-CHR")).toBe(4);
  });
});