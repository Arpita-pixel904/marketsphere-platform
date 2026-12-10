import crypto from "node:crypto";

export class CommerceIntegrationsHub {
  constructor({ webhookSecret = "ms-webhook-secret-key", maxRetries = 2 } = {}) {
    this.webhookSecret = webhookSecret;
    this.maxRetries = maxRetries;
    this.paymentIntents = new Map();
    this.shipments = new Map();
    this.processedWebhookEvents = new Set();
    this.auditLog = [];
  }

  signWebhookPayload(rawPayload) {
    return crypto
      .createHmac("sha256", this.webhookSecret)
      .update(rawPayload)
      .digest("hex");
  }

  async createPaymentIntent({ idempotencyKey, orderId, amount, currency = "USD", simulateOutage = false }) {
    if (!idempotencyKey || !orderId || typeof amount !== "number" || amount <= 0) {
      throw new Error("Validation error: idempotencyKey, orderId, and positive amount are required");
    }

    if (this.paymentIntents.has(idempotencyKey)) {
      return this.paymentIntents.get(idempotencyKey);
    }

    let attempt = 0;
    while (attempt <= this.maxRetries) {
      attempt += 1;
      try {
        if (simulateOutage) {
          throw new Error("PAYMENT_GATEWAY_TIMEOUT");
        }

        const intent = {
          paymentId: `PAY-${this.paymentIntents.size + 101}`,
          orderId,
          amount: Number(amount.toFixed(2)),
          currency,
          status: "AUTHORIZED",
          attempts: attempt,
          fallbackQueued: false
        };
        this.paymentIntents.set(idempotencyKey, intent);
        this.auditLog.push({ type: "PAYMENT_AUTHORIZED", orderId, paymentId: intent.paymentId });
        return intent;
      } catch {
        if (attempt > this.maxRetries) {
          const deferredRecord = {
            paymentId: `PAY-DEFERRED-${this.paymentIntents.size + 101}`,
            orderId,
            amount: Number(amount.toFixed(2)),
            currency,
            status: "DEFERRED_RETRY_QUEUE",
            attempts: attempt,
            fallbackQueued: true
          };
          this.paymentIntents.set(idempotencyKey, deferredRecord);
          this.auditLog.push({ type: "PAYMENT_DEFERRED", orderId, attempts: attempt });
          return deferredRecord;
        }
      }
    }
  }

  createShipmentLabel({ orderId, carrier = "BlueDartExpress", postalCode }) {
    if (!orderId || !/^\d{6}$/.test(String(postalCode || ""))) {
      throw new Error("Validation error: orderId and valid 6-digit postalCode are required");
    }

    if (this.shipments.has(orderId)) {
      return this.shipments.get(orderId);
    }

    const shipment = {
      trackingNumber: `TRK-${carrier.slice(0, 3).toUpperCase()}-${10000 + this.shipments.size + 1}`,
      orderId,
      carrier,
      postalCode: String(postalCode),
      status: "LABEL_CREATED"
    };
    this.shipments.set(orderId, shipment);
    this.auditLog.push({ type: "SHIPMENT_CREATED", orderId, trackingNumber: shipment.trackingNumber });
    return shipment;
  }

  handleSignedWebhook({ rawBody, signature }) {
    const expected = this.signWebhookPayload(rawBody);
    if (!signature || signature !== expected) {
      throw new Error("Security error: Invalid webhook HMAC signature");
    }

    const event = JSON.parse(rawBody);
    if (!event.eventId || !event.type) {
      throw new Error("Validation error: Webhook eventId and type are required");
    }

    if (this.processedWebhookEvents.has(event.eventId)) {
      return { accepted: true, duplicateIgnored: true, eventId: event.eventId };
    }

    this.processedWebhookEvents.add(event.eventId);
    this.auditLog.push({ type: "WEBHOOK_PROCESSED", eventId: event.eventId, eventType: event.type });
    return { accepted: true, duplicateIgnored: false, eventId: event.eventId };
  }
}