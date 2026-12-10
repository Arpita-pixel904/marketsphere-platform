// Structured observability telemetry & per-tenant FinOps cost/budget guard

const MODEL_PRICING_PER_1K_TOKENS = {
  "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
  "gpt-4o": { input: 0.0025, output: 0.01 }
};

export class ObservabilityAndFinOpsEngine {
  constructor({ defaultDailyBudgetUsd = 5.0 } = {}) {
    this.defaultDailyBudgetUsd = defaultDailyBudgetUsd;
    this.tenantBudgets = new Map();
    this.events = [];
  }

  setTenantBudget({ tenantId, budgetUsd, actorRole }) {
    if (actorRole !== "admin") {
      throw new Error("Authorization error: Only admin role can modify FinOps tenant budgets");
    }
    if (!tenantId || typeof budgetUsd !== "number" || budgetUsd <= 0) {
      throw new Error("Validation error: tenantId and positive budgetUsd are required");
    }
    this.tenantBudgets.set(tenantId, budgetUsd);
  }

  recordRequestTelemetry({
    correlationId,
    tenantId,
    route,
    model = "gpt-4o-mini",
    promptTokens,
    completionTokens,
    latencyMs,
    statusCode
  }) {
    if (!correlationId || !tenantId || !route) {
      throw new Error("Validation error: correlationId, tenantId, and route are required");
    }
    if (promptTokens < 0 || completionTokens < 0 || latencyMs < 0) {
      throw new Error("Validation error: Token counts and latencyMs must be non-negative");
    }

    const rates = MODEL_PRICING_PER_1K_TOKENS[model] || MODEL_PRICING_PER_1K_TOKENS["gpt-4o-mini"];
    const costUsd = Number(
      ((promptTokens / 1000) * rates.input + (completionTokens / 1000) * rates.output).toFixed(6)
    );

    const entry = {
      correlationId,
      tenantId,
      route,
      model,
      promptTokens,
      completionTokens,
      latencyMs,
      statusCode,
      costUsd
    };
    this.events.push(entry);

    const budgetLimit = this.tenantBudgets.get(tenantId) ?? this.defaultDailyBudgetUsd;
    const totalTenantSpend = this.getTenantSpend(tenantId);

    return {
      recorded: true,
      costUsd,
      totalTenantSpend,
      budgetExceeded: totalTenantSpend > budgetLimit,
      recommendedFallbackModel: totalTenantSpend > budgetLimit ? "deterministic-cache-only" : model
    };
  }

  getTenantSpend(tenantId) {
    const sum = this.events
      .filter((e) => e.tenantId === tenantId)
      .reduce((acc, e) => acc + e.costUsd, 0);
    return Number(sum.toFixed(6));
  }

  getServiceMetrics(route) {
    const filtered = route ? this.events.filter((e) => e.route === route) : this.events;
    if (filtered.length === 0) {
      return { count: 0, errorRate: 0, p95LatencyMs: 0 };
    }
    const sortedLatencies = filtered.map((e) => e.latencyMs).sort((a, b) => a - b);
    const p95Index = Math.min(sortedLatencies.length - 1, Math.ceil(sortedLatencies.length * 0.95) - 1);
    const errors = filtered.filter((e) => e.statusCode >= 500).length;

    return {
      count: filtered.length,
      errorRate: Number((errors / filtered.length).toFixed(4)),
      p95LatencyMs: sortedLatencies[p95Index]
    };
  }
}