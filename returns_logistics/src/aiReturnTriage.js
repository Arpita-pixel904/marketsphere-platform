export function triageReturnRequest({
  amount,
  reasonCode,
  buyerPriorReturnsCount = 0,
  simulateModelTimeout = false
}) {
  // Deterministic safe fallback: always require warehouse inspection if AI triage times out
  if (simulateModelTimeout) {
    return {
      route: "WAREHOUSE_INSPECTION",
      abuseRisk: "UNKNOWN_FALLBACK",
      fallbackUsed: true,
      rationale: "Fallback policy: physical inspection required during AI service timeout"
    };
  }

  if (buyerPriorReturnsCount >= 5) {
    return {
      route: "MANUAL_FRAUD_REVIEW",
      abuseRisk: "HIGH",
      fallbackUsed: false,
      rationale: "Elevated historical return frequency flagged for manual review"
    };
  }

  // Low-value damaged/defective items from trusted buyers qualify for fast-track resolution after pickup
  if (amount <= 50 && reasonCode === "DAMAGED_IN_TRANSIT" && buyerPriorReturnsCount <= 1) {
    return {
      route: "FAST_TRACK_REFUND",
      abuseRisk: "LOW",
      fallbackUsed: false,
      rationale: "Low-value transit damage eligible for fast-track settlement"
    };
  }

  return {
    route: "WAREHOUSE_INSPECTION",
    abuseRisk: "LOW",
    fallbackUsed: false,
    rationale: "Standard reverse logistics pickup and warehouse QC verification"
  };
}