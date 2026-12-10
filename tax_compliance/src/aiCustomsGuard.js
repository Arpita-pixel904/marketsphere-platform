const SANCTIONED_COUNTRIES = new Set(["KP", "IR", "SY"]);

const HS_RULES = [
  { keywords: ["headphone", "earbud", "audio", "speaker"], hsCode: "8518.30", dutyRate: 0.1 },
  { keywords: ["usb", "hub", "keyboard", "dock", "adapter"], hsCode: "8471.80", dutyRate: 0.05 },
  { keywords: ["jacket", "apparel", "shirt", "coat"], hsCode: "6201.40", dutyRate: 0.12 },
  { keywords: ["desk", "mat", "ergonomic", "office"], hsCode: "3926.10", dutyRate: 0.08 }
];

export function classifyCustomsCompliance({
  productName,
  destinationCountry,
  simulateClassifierTimeout = false
}) {
  const country = String(destinationCountry || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    throw new Error("Validation error: destinationCountry must be a valid 2-letter ISO code");
  }

  if (SANCTIONED_COUNTRIES.has(country)) {
    return {
      exportAllowed: false,
      hsCode: "RESTRICTED",
      importDutyRate: 0,
      reason: `Export blocked: Destination ${country} is under trade embargo restrictions`,
      fallbackUsed: false
    };
  }

  if (simulateClassifierTimeout) {
    return {
      exportAllowed: true,
      hsCode: "9999.00",
      importDutyRate: 0.15,
      reason: "Fallback tariff applied due to AI HS-code classifier timeout",
      fallbackUsed: true
    };
  }

  const lower = String(productName || "").toLowerCase();
  const matched = HS_RULES.find((rule) => rule.keywords.some((kw) => lower.includes(kw)));

  return {
    exportAllowed: true,
    hsCode: matched ? matched.hsCode : "9999.00",
    importDutyRate: matched ? matched.dutyRate : 0.1,
    reason: matched
      ? `Matched HS tariff ${matched.hsCode} from product nomenclature`
      : "General merchandise tariff applied",
    fallbackUsed: false
  };
}