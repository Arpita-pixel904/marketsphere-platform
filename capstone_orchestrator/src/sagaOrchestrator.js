import { z } from "zod";

const checkoutSagaSchema = z.object({
  idempotencyKey: z.string().trim().min(6),
  buyerId: z.string().trim().min(2),
  postalCode: z.string().regex(/^\d{6}$/, "Valid 6-digit postal code required"),
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(3),
        sellerId: z.string().trim().min(3),
        quantity: z.number().int().min(1).max(20),
        unitPrice: z.number().positive()
      })
    )
    .min(1, "At least one cart item is required"),
  simulatePaymentFailure: z.boolean().optional(),
  simulateShippingFailure: z.boolean().optional()
});

export class MultiVendorOrderSaga {
  constructor(initialInventory = {}) {
    this.availableStock = new Map(Object.entries(initialInventory));
    this.completedSagas = new Map();
    this.orders = new Map();
    this.sagaEvents = [];
  }

  getStock(sku) {
    return this.availableStock.get(sku) ?? 0;
  }

  executeCheckoutSaga(rawInput) {
    const parsed = checkoutSagaSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const input = parsed.data;
    if (this.completedSagas.has(input.idempotencyKey)) {
      return this.completedSagas.get(input.idempotencyKey);
    }

    const orderId = `CAP-ORD-${this.orders.size + 1001}`;
    const reservedItems = [];

    // Step 1: Reserve inventory across all SKUs atomically
    for (const item of input.items) {
      const current = this.getStock(item.sku);
      if (current < item.quantity) {
        // Compensate any partial holds already acquired
        for (const held of reservedItems) {
          this.availableStock.set(held.sku, this.getStock(held.sku) + held.quantity);
        }
        throw new Error(`Insufficient stock for SKU ${item.sku}`);
      }
      this.availableStock.set(item.sku, current - item.quantity);
      reservedItems.push(item);
    }
    this.sagaEvents.push({ orderId, step: "INVENTORY_RESERVED", count: reservedItems.length });

    // Step 2: Authorize payment; compensate inventory on payment failure
    const totalAmount = Number(
      input.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0).toFixed(2)
    );
    if (input.simulatePaymentFailure) {
      for (const held of reservedItems) {
        this.availableStock.set(held.sku, this.getStock(held.sku) + held.quantity);
      }
      this.sagaEvents.push({ orderId, step: "COMPENSATED_PAYMENT_FAILURE" });
      const failedResult = {
        orderId,
        buyerId: input.buyerId,
        status: "ROLLED_BACK",
        failureReason: "Payment authorization declined; inventory reservations released",
        totalAmount,
        subOrders: []
      };
      this.orders.set(orderId, failedResult);
      this.completedSagas.set(input.idempotencyKey, failedResult);
      return failedResult;
    }
    this.sagaEvents.push({ orderId, step: "PAYMENT_AUTHORIZED", totalAmount });

    // Step 3: Split master order into per-vendor sub-orders & dispatch shipment labels
    if (input.simulateShippingFailure) {
      for (const held of reservedItems) {
        this.availableStock.set(held.sku, this.getStock(held.sku) + held.quantity);
      }
      this.sagaEvents.push({ orderId, step: "COMPENSATED_SHIPPING_FAILURE" });
      const failedResult = {
        orderId,
        buyerId: input.buyerId,
        status: "ROLLED_BACK",
        failureReason: "Carrier dispatch unavailable; payment voided and inventory released",
        totalAmount,
        subOrders: []
      };
      this.orders.set(orderId, failedResult);
      this.completedSagas.set(input.idempotencyKey, failedResult);
      return failedResult;
    }

    const bySeller = new Map();
    for (const item of input.items) {
      const list = bySeller.get(item.sellerId) || [];
      list.push(item);
      bySeller.set(item.sellerId, list);
    }

    const subOrders = Array.from(bySeller.entries()).map(([sellerId, sellerItems], idx) => ({
      subOrderId: `${orderId}-S${idx + 1}`,
      sellerId,
      items: sellerItems,
      subtotal: Number(
        sellerItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0).toFixed(2)
      ),
      trackingNumber: `MS-TRK-${sellerId}-${idx + 1}`,
      fulfillmentStatus: "DISPATCHED"
    }));

    const confirmedOrder = {
      orderId,
      buyerId: input.buyerId,
      status: "CONFIRMED",
      totalAmount,
      subOrders
    };

    this.orders.set(orderId, confirmedOrder);
    this.completedSagas.set(input.idempotencyKey, confirmedOrder);
    this.sagaEvents.push({ orderId, step: "SAGA_COMPLETED", subOrderCount: subOrders.length });
    return confirmedOrder;
  }
}