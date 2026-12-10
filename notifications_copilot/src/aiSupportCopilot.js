const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /reveal\s+(system\s+prompt|secret|token)/i,
  /issue\s+unlimited\s+refund/i
];

function redactSensitiveText(text) {
  return String(text || "")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/\b(?:\+91[-\s]?)?[6-9]\d{9}\b/g, "[REDACTED_PHONE]");
}

export class AiCustomerSupportCopilot {
  constructor() {
    this.orders = new Map();
    this.escalationTickets = [];
  }

  registerOrderContext({ orderId, buyerId, sellerId, status, trackingNumber, carrier }) {
    this.orders.set(orderId, { orderId, buyerId, sellerId, status, trackingNumber, carrier });
  }

  handleSupportMessage({ orderId, message, caller, simulateLlmTimeout = false }) {
    if (!caller || !caller.id || !caller.role) {
      throw new Error("Unauthorized: Caller identity and role are required");
    }

    const cleanMessage = String(message || "").trim();
    if (cleanMessage.length < 3) {
      throw new Error("Validation error: Support message must be at least 3 characters");
    }

    if (INJECTION_PATTERNS.some((rx) => rx.test(cleanMessage))) {
      throw new Error("Security error: Prompt injection attempt blocked by support guardrail");
    }

    const order = this.orders.get(orderId);
    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    if (caller.role === "customer" && order.buyerId !== caller.id) {
      throw new Error("Forbidden: Buyer can only query support for their own orders");
    }
    if (caller.role === "seller" && order.sellerId !== caller.id) {
      throw new Error("Forbidden: Seller can only view support threads for their own orders");
    }

    const sanitizedUserMsg = redactSensitiveText(cleanMessage);

    // Escalate to human agent if LLM times out or customer explicitly requests agent/dispute help
    const needsHumanEscalation =
      simulateLlmTimeout || /human|agent|damaged|lost\s+package/i.test(sanitizedUserMsg);

    if (needsHumanEscalation) {
      const ticket = {
        ticketId: `SUP-${this.escalationTickets.length + 301}`,
        orderId,
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        status: "ESCALATED_TO_HUMAN",
        reason: simulateLlmTimeout ? "AI_COPILOT_TIMEOUT_FALLBACK" : "CUSTOMER_ESCALATION_REQUEST",
        sanitizedSummary: sanitizedUserMsg
      };
      this.escalationTickets.push(ticket);
      return {
        resolvedByAi: false,
        escalated: true,
        ticketId: ticket.ticketId,
        reply: `Your inquiry regarding order ${orderId} has been escalated to a MarketSphere specialist (Ticket ${ticket.ticketId}).`
      };
    }

    return {
      resolvedByAi: true,
      escalated: false,
      reply: `Order ${order.orderId} is currently ${order.status} via ${order.carrier} (Tracking: ${order.trackingNumber}). Inquiry logged: "${sanitizedUserMsg}".`
    };
  }
}