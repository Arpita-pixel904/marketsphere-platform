const PROHIBITED_TERMS = [
  /replica\s+luxury/i,
  /counterfeit/i,
  /unapproved\s+medical\s+cure/i,
  /bypass\s+checkout/i,
  /pay\s+via\s+whatsapp/i,
  /https?:\/\/bit\.ly/i
];

const OFF_PLATFORM_CONTACT = /\b(?:\+91[-\s]?)?[6-9]\d{9}\b|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export function inspectMarketplaceContent(text, { simulateClassifierTimeout = false } = {}) {
  const value = String(text || "").trim();
  if (!value) {
    return { allowed: false, riskLevel: "HIGH", flags: ["EMPTY_CONTENT"], fallbackUsed: false };
  }

  // Deterministic rule-based fallback if ML safety classifier times out
  if (simulateClassifierTimeout) {
    const basicBlocked = PROHIBITED_TERMS.some((rx) => rx.test(value));
    return {
      allowed: !basicBlocked,
      riskLevel: basicBlocked ? "HIGH" : "LOW",
      flags: basicBlocked ? ["FALLBACK_POLICY_MATCH"] : [],
      fallbackUsed: true
    };
  }

  const flags = [];
  for (const rx of PROHIBITED_TERMS) {
    if (rx.test(value)) {
      flags.push("PROHIBITED_OR_BYPASS_TERM");
      break;
    }
  }

  if (OFF_PLATFORM_CONTACT.test(value)) {
    flags.push("OFF_PLATFORM_CONTACT_LEAK");
  }

  return {
    allowed: flags.length === 0,
    riskLevel: flags.length > 0 ? "HIGH" : "LOW",
    flags,
    fallbackUsed: false
  };
}