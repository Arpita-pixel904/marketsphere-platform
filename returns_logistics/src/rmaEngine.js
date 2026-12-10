import { z } from "zod";
import { triageReturnRequest } from "./aiReturnTriage.js";

const NON_RETURNABLE_CATEGORIES = new Set(["Perishables", "Personal Hygiene", "Digital Gift Cards"]);

const rmaRequestSchema = z.object({
  rmaId: z.string().trim().min(3),
  orderId: z.string().trim().min(3),
  buyerId: z.string().trim().min(3),
  sellerId: z.string().trim().min(3),
  sku: z.string().trim().min(3),
  category: z.string().trim().min(2),
  amount: z.number().positive(),
  daysSinceDelivery: z.number().int().min(0),
  reasonCode: z.enum(["DEFECTIVE_ITEM", "WRONG_ITEM_SENT", "DAMAGED_IN_TRANSIT", "NO_LONGER_NEEDED"]),
  buyerPriorReturnsCount: z.number().int().min(0).default(0)
});

export class ReverseLogisticsEngine {
  constructor({ maxReturnWindowDays = 14 } = {}) {
    this.maxReturnWindowDays = maxReturnWindowDays;
    this.rmas = new Map();
    this.orderOwners = new Map();
  }

  registerDeliveredOrder({ orderId, buyerId, sellerId }) {
    this.orderOwners.set(orderId, { buyerId, sellerId });
  }

  createReturnRequest(rawInput, { caller, simulateModelTimeout = false } = {}) {
    if (!caller || !caller.id || !caller.role) {
      throw new Error("Unauthorized: Caller identity and role are required");
    }

    const parsed = rmaRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const data = parsed.data;
    const owner = this.orderOwners.get(data.orderId);
    if (!owner || owner.buyerId !== caller.id || caller.id !== data.buyerId) {
      throw new Error("Authorization error: Buyer does not own this delivered order");
    }

    if (NON_RETURNABLE_CATEGORIES.has(data.category)) {
      throw new Error(`Policy error: Category '${data.category}' is non-returnable`);
    }

    if (data.daysSinceDelivery > this.maxReturnWindowDays) {
      throw new Error(
        `Policy error: Return window of ${this.maxReturnWindowDays} days has expired (${data.daysSinceDelivery} days elapsed)`
      );
    }

    const triage = triageReturnRequest({
      amount: data.amount,
      reasonCode: data.reasonCode,
      buyerPriorReturnsCount: data.buyerPriorReturnsCount,
      simulateModelTimeout
    });

    const rmaRecord = {
      ...data,
      triage,
      status: triage.route === "FAST_TRACK_REFUND" ? "REFUND_APPROVED" : "PICKUP_SCHEDULED",
      pickupTrackingId: `RMA-PKP-${this.rmas.size + 501}`,
      restocked: false,
      refundReleased: triage.route === "FAST_TRACK_REFUND"
    };

    this.rmas.set(data.rmaId, rmaRecord);
    return rmaRecord;
  }

  completeWarehouseInspection({ rmaId, passedQc, inspector }) {
    if (!inspector || (inspector.role !== "seller" && inspector.role !== "admin")) {
      throw new Error("Authorization error: Only seller or admin can record warehouse QC inspection");
    }

    const rma = this.rmas.get(rmaId);
    if (!rma) {
      throw new Error(`RMA not found: ${rmaId}`);
    }
    if (inspector.role === "seller" && inspector.id !== rma.sellerId) {
      throw new Error("Forbidden: Seller cannot inspect another vendor's RMA");
    }
    if (rma.status !== "PICKUP_SCHEDULED") {
      throw new Error(`Invalid state transition from ${rma.status}`);
    }

    if (passedQc) {
      rma.status = "REFUND_APPROVED";
      rma.refundReleased = true;
      rma.restocked = rma.reasonCode === "NO_LONGER_NEEDED" || rma.reasonCode === "WRONG_ITEM_SENT";
    } else {
      rma.status = "INSPECTION_REJECTED";
      rma.refundReleased = false;
      rma.restocked = false;
    }

    return rma;
  }
}