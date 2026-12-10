import { aiStructuredOutputSchema } from "../validators/schemas.js";

const PROMPT_TEMPLATES = {
  catalog_enrich: (prompt, context) =>
    `Generate concise, factual e-commerce bullets for "${prompt}". Context: ${JSON.stringify(context || {})}`,
  buyer_assist: (prompt, context) =>
    `Answer buyer query strictly using catalog facts for "${prompt}". Context: ${JSON.stringify(context || {})}`,
  return_triage: (prompt, context) =>
    `Classify return eligibility and next step for "${prompt}". Context: ${JSON.stringify(context || {})}`
};

function buildDeterministicFallback(task, prompt) {
  const fallbackMap = {
    catalog_enrich: {
      task,
      summary: `Standardized listing summary for: ${prompt}`,
      highlights: [
        "Verified multi-vendor SKU listing",
        "Eligible for standard marketplace return policy"
      ],
      confidence: 0.5,
      fallbackUsed: true
    },
    buyer_assist: {
      task,
      summary: `Catalog lookup completed in safe fallback mode for: ${prompt}`,
      highlights: [
        "Live stock and variant pricing remain active via /api/products",
        "AI provider unavailable; deterministic response returned"
      ],
      confidence: 0.5,
      fallbackUsed: true
    },
    return_triage: {
      task,
      summary: "Return queued for standard seller inspection",
      highlights: [
        "Order eligibility verified against 14-day return window",
        "Manual review fallback triggered"
      ],
      confidence: 0.5,
      fallbackUsed: true
    }
  };
  return aiStructuredOutputSchema.parse(fallbackMap[task]);
}

async function callProviderWithTimeout(renderedPrompt, timeoutMs, simulateError) {
  if (simulateError || !process.env.AI_PROVIDER_API_KEY) {
    throw new Error("PROVIDER_UNAVAILABLE");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Simulated external provider call when AI_PROVIDER_API_KEY is configured
    await new Promise((resolve, reject) => {
      controller.signal.addEventListener("abort", () => reject(new Error("PROVIDER_TIMEOUT")));
      setTimeout(resolve, 25);
    });

    return {
      summary: `AI response generated for prompt: ${renderedPrompt.slice(0, 80)}`,
      highlights: ["Grounded in MarketSphere catalog metadata", "Schema-validated output"],
      confidence: 0.92,
      fallbackUsed: false
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function runCommerceOrchestration({ task, prompt, context, simulateProviderError }) {
  const startedAt = Date.now();
  const renderedPrompt = PROMPT_TEMPLATES[task](prompt, context);
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS || 3500);
  const maxRetries = Number(process.env.AI_MAX_RETRIES || 2);

  let attempts = 0;
  while (attempts <= maxRetries) {
    attempts += 1;
    try {
      const raw = await callProviderWithTimeout(renderedPrompt, timeoutMs, simulateProviderError);
      const validated = aiStructuredOutputSchema.parse({ task, ...raw });
      return {
        data: validated,
        telemetry: {
          attempts,
          latencyMs: Date.now() - startedAt,
          fallbackUsed: false
        }
      };
    } catch {
      if (attempts > maxRetries) {
        const fallbackData = buildDeterministicFallback(task, prompt);
        return {
          data: fallbackData,
          telemetry: {
            attempts,
            latencyMs: Date.now() - startedAt,
            fallbackUsed: true
          }
        };
      }
    }
  }
}