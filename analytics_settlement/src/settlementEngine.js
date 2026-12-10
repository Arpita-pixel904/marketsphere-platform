import { z } from "zod";

const ledgerEntrySchema = z.object({
  entryId: z.string().trim().min(3),
  sellerId: z.string().trim().min(3),
  orderId: z.string().trim().min(3),
  type: z.enum(["ORDER_SALE", "RETURN_REFUND"]),
  grossAmount: z.number().positive(),
  commissionRate: z.number().min(0).max(0.5)
});

export class SellerSettlementEngine {
  constructor() {
    this.entries = [];
    this.seenEntryIds = new Set();
  }

  recordEntry(rawEntry) {
    const parsed = ledgerEntrySchema.safeParse(rawEntry);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const entry = parsed.data;
    if (this.seenEntryIds.has(entry.entryId)) {
      return { recorded: false, duplicateIgnored: true, entryId: entry.entryId };
    }

    const commissionAmount = Number((entry.grossAmount * entry.commissionRate).toFixed(2));
    const netSellerDelta = Number((entry.grossAmount - commissionAmount).toFixed(2));
    const signedNet = entry.type === "ORDER_SALE" ? netSellerDelta : -netSellerDelta;
    const signedGross = entry.type === "ORDER_SALE" ? entry.grossAmount : -entry.grossAmount;
    const signedCommission = entry.type === "ORDER_SALE" ? commissionAmount : -commissionAmount;

    const stored = {
      ...entry,
      signedGross,
      signedCommission,
      signedNet
    };

    this.entries.push(stored);
    this.seenEntryIds.add(entry.entryId);
    return { recorded: true, duplicateIgnored: false, entry: stored };
  }

  generateSellerStatement({ sellerId, caller }) {
    if (!caller || !caller.role || !caller.id) {
      throw new Error("Unauthorized: Caller context is required");
    }
    if (caller.role !== "admin" && (caller.role !== "seller" || caller.id !== sellerId)) {
      throw new Error("Forbidden: Cross-seller settlement statement access denied");
    }

    const sellerRows = this.entries.filter((e) => e.sellerId === sellerId);
    const grossSales = Number(
      sellerRows.reduce((s, r) => s + r.signedGross, 0).toFixed(2)
    );
    const totalCommission = Number(
      sellerRows.reduce((s, r) => s + r.signedCommission, 0).toFixed(2)
    );
    const netPayable = Number(
      sellerRows.reduce((s, r) => s + r.signedNet, 0).toFixed(2)
    );

    return {
      sellerId,
      transactionCount: sellerRows.length,
      grossSales,
      totalCommission,
      netPayable,
      payoutEligible: netPayable > 0
    };
  }
}