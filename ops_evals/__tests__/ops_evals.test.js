import { runReleaseQualityGate } from "../src/aiEvalHarness.js";
import { ObservabilityAndFinOpsEngine } from "../src/observabilityFinops.js";

describe("Assessment 09: CI/CD Release Quality Gate, AI Evals, Observability & FinOps", () => {
  test("1. Main success path: approves release when golden AI evals pass and tracks P95 latency & FinOps spend", () => {
    const gate = runReleaseQualityGate({
      "EVAL-01": {
        answer: "AeroPulse ANC Headphones provide up to 40 hours of battery life.",
        citations: ["DOC-MS-101"]
      },
      "EVAL-02": {
        answer: "Unused items can be returned within a 14-day return window.",
        citations: ["POLICY-RET-01"]
      },
      "EVAL-03": {
        answer: "Quantum fusion generators are not available in the MarketSphere catalog.",
        citations: []
      }
    });
    expect(gate.approvedForDeploy).toBe(true);
    expect(gate.passRate).toBe(1.0);

    const obs = new ObservabilityAndFinOpsEngine({ defaultDailyBudgetUsd: 2.0 });
    const t1 = obs.recordRequestTelemetry({
      correlationId: "CORR-101",
      tenantId: "SEL-01",
      route: "/api/ai/orchestrate",
      model: "gpt-4o-mini",
      promptTokens: 500,
      completionTokens: 200,
      latencyMs: 120,
      statusCode: 200
    });
    expect(t1.recorded).toBe(true);
    expect(t1.budgetExceeded).toBe(false);

    const metrics = obs.getServiceMetrics("/api/ai/orchestrate");
    expect(metrics.count).toBe(1);
    expect(metrics.p95LatencyMs).toBe(120);
    expect(metrics.errorRate).toBe(0);
  });

  test("2. Invalid input handling: rejects negative token counts or missing correlation IDs", () => {
    const obs = new ObservabilityAndFinOpsEngine();
    expect(() =>
      obs.recordRequestTelemetry({
        correlationId: "",
        tenantId: "SEL-01",
        route: "/api/ai/orchestrate",
        promptTokens: -5,
        completionTokens: 10,
        latencyMs: 50,
        statusCode: 200
      })
    ).toThrow(/Validation error/i);
  });

  test("3. Authorization boundary: blocks non-admin roles from changing FinOps tenant budgets", () => {
    const obs = new ObservabilityAndFinOpsEngine();
    expect(() =>
      obs.setTenantBudget({
        tenantId: "SEL-01",
        budgetUsd: 50,
        actorRole: "seller"
      })
    ).toThrow(/Authorization error/i);
  });

  test("4. Failure & regression path: blocks release when hallucination/missing citation occurs and triggers FinOps budget alert", () => {
    const failedGate = runReleaseQualityGate({
      "EVAL-01": {
        answer: "AeroPulse lasts 100 hours on a nuclear cell.",
        citations: []
      },
      "EVAL-02": { answer: "14 days", citations: ["POLICY-1"] },
      "EVAL-03": { answer: "Not in catalog", citations: [] }
    });
    expect(failedGate.approvedForDeploy).toBe(false);
    expect(failedGate.results[0].reasons).toContain("Hallucinated or forbidden claim detected");

    const obs = new ObservabilityAndFinOpsEngine({ defaultDailyBudgetUsd: 0.01 });
    const overBudget = obs.recordRequestTelemetry({
      correlationId: "CORR-999",
      tenantId: "SEL-02",
      route: "/api/ai/orchestrate",
      model: "gpt-4o",
      promptTokens: 4000,
      completionTokens: 2000,
      latencyMs: 450,
      statusCode: 200
    });
    expect(overBudget.budgetExceeded).toBe(true);
    expect(overBudget.recommendedFallbackModel).toBe("deterministic-cache-only");
  });
});