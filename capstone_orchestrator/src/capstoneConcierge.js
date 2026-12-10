export class CapstoneOrderConcierge {
  constructor(sagaEngine) {
    this.sagaEngine = sagaEngine;
  }

  queryOrderStatus({ orderId, caller }) {
    if (!caller || !caller.role || !caller.id) {
      throw new Error("Unauthorized: Caller identity and role are required");
    }

    const order = this.sagaEngine.orders.get(orderId);
    if (!order) {
      return {
        found: false,
        summary: `Order ${orderId} was not found in MarketSphere records.`
      };
    }

    // Customers may only inspect their own orders; sellers only see their own sub-orders
    if (caller.role === "customer" && order.buyerId !== caller.id) {
      throw new Error("Forbidden: Customer cannot inspect another buyer's order");
    }

    if (caller.role === "seller") {
      const vendorSubOrders = order.subOrders.filter((so) => so.sellerId === caller.id);
      if (vendorSubOrders.length === 0) {
        throw new Error("Forbidden: Seller has no sub-orders in this order");
      }
      return {
        found: true,
        orderId: order.orderId,
        status: order.status,
        visibleSubOrders: vendorSubOrders,
        summary: `Seller ${caller.id} has ${vendorSubOrders.length} sub-order(s) in ${order.orderId} (${order.status}).`
      };
    }

    return {
      found: true,
      orderId: order.orderId,
      status: order.status,
      totalAmount: order.totalAmount,
      visibleSubOrders: order.subOrders,
      summary: `Order ${order.orderId} is ${order.status} across ${order.subOrders.length} vendor fulfillment package(s).`
    };
  }
}