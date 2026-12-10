import { z } from "zod";
import { classifyCustomsCompliance } from "./aiCustomsGuard.js";

const GST_RATES_BY_CATEGORY = {
  Electronics: 0.18,
  Accessories: 0.18,
  "Home & Office": 0.12,
  Apparel: 0.05
};

const DESTINATION_VAT_RATES = {
  IN: 0,
  US: 0.07,
  DE: 0.19,
  GB: 0.2
};

const taxQuoteSchema = z.object({
  invoiceId: z.string().trim().min(3),
  sellerId: z.string().trim().min(3),
  productName: z.string().trim().min(3),
  category: z.enum(["Electronics", "Accessories", "Home & Office", "Apparel"]),
  taxableAmount: z.number().positive(),
  originCountry: z.string().trim().length(2),
  destinationCountry: z.string().trim().length(2),
  originState: z.string().trim().min(2).optional(),
  destinationState: z.string().trim().min(2).optional()
});

function round2(num) {
  return Number(num.toFixed(2));
}

export class CrossBorderTaxEngine {
  constructor() {
    this.taxLedger = [];
  }

  calculateAndRecordTax(rawInput, options = {}) {
    const parsed = taxQuoteSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const data = parsed.data;
    const origin = data.originCountry.toUpperCase();
    const dest = data.destinationCountry.toUpperCase();

    const customs = classifyCustomsCompliance({
      productName: data.productName,
      destinationCountry: dest,
      simulateClassifierTimeout: options.simulateClassifierTimeout
    });

    if (!customs.exportAllowed) {
      throw new Error(`Compliance error: ${customs.reason}`);
    }

    let taxBreakdown;
    if (origin === "IN" && dest === "IN") {
      if (!data.originState || !data.destinationState) {
        throw new Error("Validation error: originState and destinationState are required for domestic India GST");
      }
      const gstRate = GST_RATES_BY_CATEGORY[data.category];
      const totalGst = round2(data.taxableAmount * gstRate);
      const isIntraState = data.originState.toUpperCase() === data.destinationState.toUpperCase();

      taxBreakdown = isIntraState
        ? {
            regime: "IN_GST_INTRA",
            cgst: round2(totalGst / 2),
            sgst: round2(totalGst / 2),
            igst: 0,
            customsDuty: 0,
            importVat: 0,
            totalTax: totalGst
          }
        : {
            regime: "IN_GST_INTER",
            cgst: 0,
            sgst: 0,
            igst: totalGst,
            customsDuty: 0,
            importVat: 0,
            totalTax: totalGst
          };
    } else {
      const vatRate = DESTINATION_VAT_RATES[dest] ?? 0.1;
      const customsDuty = round2(data.taxableAmount * customs.importDutyRate);
      const importVat = round2((data.taxableAmount + customsDuty) * vatRate);
      taxBreakdown = {
        regime: "CROSS_BORDER_DDP",
        cgst: 0,
        sgst: 0,
        igst: 0,
        customsDuty,
        importVat,
        totalTax: round2(customsDuty + importVat)
      };
    }

    const record = {
      invoiceId: data.invoiceId,
      sellerId: data.sellerId,
      hsCode: customs.hsCode,
      fallbackUsed: customs.fallbackUsed,
      taxableAmount: round2(data.taxableAmount),
      ...taxBreakdown,
      grandTotal: round2(data.taxableAmount + taxBreakdown.totalTax)
    };

    this.taxLedger.push(record);
    return record;
  }

  getSellerTaxSummary({ sellerId, caller }) {
    if (!caller || !caller.id || !caller.role) {
      throw new Error("Unauthorized: Caller context is required");
    }
    if (caller.role !== "admin" && (caller.role !== "seller" || caller.id !== sellerId)) {
      throw new Error("Forbidden: Cross-seller tax ledger access denied");
    }

    const rows = this.taxLedger.filter((r) => r.sellerId === sellerId);
    return {
      sellerId,
      invoiceCount: rows.length,
      totalTaxableSales: round2(rows.reduce((s, r) => s + r.taxableAmount, 0)),
      totalTaxCollected: round2(rows.reduce((s, r) => s + r.totalTax, 0))
    };
  }
}