import { z } from "zod";

const dispatchSchema = z.object({
  eventId: z.string().trim().min(3),
  recipientId: z.string().trim().min(3),
  recipientRole: z.enum(["customer", "seller"]),
  channel: z.enum(["EMAIL", "SMS", "PUSH", "WEBHOOK"]),
  template: z.enum(["ORDER_CONFIRMED", "SHIPMENT_DISPATCHED", "SETTLEMENT_PAID", "RETURN_APPROVED"]),
  payload: z.record(z.any()),
  simulateChannelOutage: z.boolean().optional()
});

export class MultiChannelNotificationEngine {
  constructor({ maxRetries = 2 } = {}) {
    this.maxRetries = maxRetries;
    this.deliveredEvents = new Map();
    this.deadLetterQueue = [];
    this.deliveryHistory = [];
  }

  dispatchEvent(rawInput) {
    const parsed = dispatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const event = parsed.data;
    if (this.deliveredEvents.has(event.eventId)) {
      return {
        ...this.deliveredEvents.get(event.eventId),
        duplicateIgnored: true
      };
    }

    let attempts = 0;
    while (attempts <= this.maxRetries) {
      attempts += 1;
      if (!event.simulateChannelOutage) {
        const receipt = {
          eventId: event.eventId,
          recipientId: event.recipientId,
          recipientRole: event.recipientRole,
          channel: event.channel,
          template: event.template,
          status: "DELIVERED",
          attempts,
          duplicateIgnored: false
        };
        this.deliveredEvents.set(event.eventId, receipt);
        this.deliveryHistory.push(receipt);
        return receipt;
      }
    }

    const dlqRecord = {
      eventId: event.eventId,
      recipientId: event.recipientId,
      recipientRole: event.recipientRole,
      channel: event.channel,
      template: event.template,
      status: "QUEUED_IN_DLQ",
      attempts,
      duplicateIgnored: false,
      failureReason: `Channel ${event.channel} unreachable after ${attempts} attempts`
    };
    this.deliveredEvents.set(event.eventId, dlqRecord);
    this.deadLetterQueue.push(dlqRecord);
    this.deliveryHistory.push(dlqRecord);
    return dlqRecord;
  }

  getRecipientLogs({ recipientId, caller }) {
    if (!caller || !caller.id || !caller.role) {
      throw new Error("Unauthorized: Caller identity and role are required");
    }
    if (caller.role !== "admin" && caller.id !== recipientId) {
      throw new Error("Forbidden: Cannot inspect another user's notification logs");
    }
    return this.deliveryHistory.filter((entry) => entry.recipientId === recipientId);
  }
}