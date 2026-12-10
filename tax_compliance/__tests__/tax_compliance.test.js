import { CrossBorderTaxEngine } from "../src/taxEngine.js";

describe("Assessment 14: Multi-Currency Tax, Cross-Border Compliance & HS-Code Classifier", () => {
  test("1. Main success path: calculates intra-state CGST/SGST and cross-border DDP customs + VAT with HS code", () => {
    const engine = new CrossBorderTaxEngine();

    // Intra-state Maharashtra (MH -> MH) Electronics at 18% GST -> 9% CGST + 9% SGST
    const domestic = engine.calculateAndRecordTax({
      invoiceId: "INV-IN-01",
      sellerId: "SEL-01",
      productName: "AeroPulse ANC Wireless Headphones",
      category: "Electronics",
      taxableAmount: 1000.0,
      originCountry: "IN",
      destinationCountry: "IN",
      originState: "MH",
      destinationState: "MH"
    });
    expect(domestic.regime).toBe("IN_GST_INTRA");
    expect(domestic.cgst).toBe(90.0);
    expect(domestic.sgst).toBe(90.0);
    expect(domestic.igst).toBe(0);
    expect(domestic.hsCode).toBe("8518.30");

    // Cross-border IN -> DE shipment (10% duty on 8518.30 = 100; 19% VAT on 1100 = 209)
    const intl = engine.calculateAndRecordTax({
      invoiceId: "INV-DE-01",
      sellerId: "SEL-01",
      productName: "AeroPulse ANC Wireless Headphones",
      category: "Electronics",
      taxableAmount: 1000.0,
      originCountry: "IN",
      destinationCountry: "DE"
    });
    expect(intl.regime).toBe("CROSS_BORDER_DDP");
    expect(intl.customsDuty).toBe(100.0);
    expect(intl.importVat).toBe(209.0);
    expect(intl.grandTotal).toBe(1309.0);
  });

  test("2. Invalid input handling: rejects missing state codes on domestic GST and negative amounts", () => {
    const engine = new CrossBorderTaxEngine();
    expect(() =>
      engine.calculateAndRecordTax({
        invoiceId: "INV-BAD-1",
        sellerId: "SEL-01",
        productName: "ThunderDock USB-C Hub",
        category: "Accessories",
        taxableAmount: 500,
        originCountry: "IN",
        destinationCountry: "IN"
      })
    ).toThrow(/originState and destinationState are required/i);
  });

  test("3. Authorization & compliance boundary: blocks sanctioned destinations and cross-seller tax ledger reads", () => {
    const engine = new CrossBorderTaxEngine();
    expect(() =>
      engine.calculateAndRecordTax({
        invoiceId: "INV-EMB-01",
        sellerId: "SEL-01",
        productName: "AeroPulse Headphones",
        category: "Electronics",
        taxableAmount: 200,
        originCountry: "IN",
        destinationCountry: "KP"
      })
    ).toThrow(/Compliance error: Export blocked/i);

    expect(() =>
      engine.getSellerTaxSummary({
        sellerId: "SEL-01",
        caller: { id: "SEL-02", role: "seller" }
      })
    ).toThrow(/Forbidden: Cross-seller tax ledger access denied/i);
  });

  test("4. Failure / fallback path: applies conservative fallback tariff code when HS classifier times out", () => {
    const engine = new CrossBorderTaxEngine();
    const fallbackInvoice = engine.calculateAndRecordTax(
      {
        invoiceId: "INV-FB-01",
        sellerId: "SEL-01",
        productName: "ErgoLift Standing Desk Mat",
        category: "Home & Office",
        taxableAmount: 200.0,
        originCountry: "IN",
        destinationCountry: "US"
      },
      { simulateClassifierTimeout: true }
    );
    expect(fallbackInvoice.fallbackUsed).toBe(true);
    expect(fallbackInvoice.hsCode).toBe("9999.00");
    // 15% fallback duty = 30.00; 7% US VAT on 230.00 = 16.10 -> totalTax = 46.10
    expect(fallbackInvoice.customsDuty).toBe(30.0);
    expect(fallbackInvoice.importVat).toBe(16.1);
  });
});