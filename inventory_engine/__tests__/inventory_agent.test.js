import { InventoryReservationEngine } from "../src/reservationEngine.js";
import { StatefulCommerceAgent } from "../src/agentWorkflow.js";

describe("Assessment 07: Inventory Reservation Engine & Stateful HITL Agent", () => {
  test("1. Main success path: prevents concurrent overselling via SKU lock and completes HITL agent workflow upon admin approval", async () => {
    const engine = new InventoryReservationEngine({ "TECH-ANC-BLK": 5 });
    const t0 = new Date("2026-12-11T12:00:00Z");

    // Two concurrent reservations of 4 units against 5 available: only one can succeed
    const results = await Promise.allSettled([
      engine.reserve({ idempotencyKey: "KEY-A", sku: "TECH-ANC-BLK", userId: "U1", quantity: 4, now: t0 }),
      engine.reserve({ idempotencyKey: "KEY-B", sku: "TECH-ANC-BLK", userId: "U2", quantity: 4, now: t0 })
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.message).toMatch(/Insufficient stock/i);

    await engine.commit(fulfilled[0].value.id, t0);
    expect(engine.getAvailable("TECH-ANC-BLK", t0)).toBe(1);

    // Stateful HITL workflow pauses on high-value refund ($150 >= $100) and resumes after admin approval
    const agent = new StatefulCommerceAgent({ maxSteps: 6, approvalThresholdAmount: 100 });
    const pausedWf = agent.startDisputeWorkflow({
      workflowId: "WF-01",
      orderId: "ORD-9001",
      sku: "TECH-ANC-BLK",
      refundAmount: 149.99,
      reason: "Defective audio jack"
    });
    expect(pausedWf.status).toBe("AWAITING_HUMAN_APPROVAL");

    const completedWf = agent.approveAndResume({
      workflowId: "WF-01",
      approverId: "ADM-01",
      approverRole: "admin"
    });
    expect(completedWf.status).toBe("COMPLETED");
    expect(completedWf.approvedBy).toBe("ADM-01");
  });

  test("2. Invalid input handling: rejects non-positive reservation quantities and invalid workflow amounts", async () => {
    const engine = new InventoryReservationEngine({ "TECH-ANC-BLK": 10 });
    await expect(
      engine.reserve({ idempotencyKey: "BAD-1", sku: "TECH-ANC-BLK", userId: "U1", quantity: 0 })
    ).rejects.toThrow(/Validation error/i);

    const agent = new StatefulCommerceAgent();
    expect(() =>
      agent.startDisputeWorkflow({
        workflowId: "WF-BAD",
        orderId: "ORD-1",
        sku: "TECH-ANC-BLK",
        refundAmount: -20
      })
    ).toThrow(/Invalid workflow input/i);
  });

  test("3. Authorization boundary: blocks customer role from approving HITL agent actions", () => {
    const agent = new StatefulCommerceAgent({ approvalThresholdAmount: 100 });
    agent.startDisputeWorkflow({
      workflowId: "WF-AUTH",
      orderId: "ORD-2",
      sku: "TECH-ANC-BLK",
      refundAmount: 120
    });

    expect(() =>
      agent.approveAndResume({
        workflowId: "WF-AUTH",
        approverId: "CUST-01",
        approverRole: "customer"
      })
    ).toThrow(/Authorization error/i);
  });

  test("4. Failure & recovery path: releases expired stock reservations automatically and enforces agent step budgets", async () => {
    const engine = new InventoryReservationEngine({ "HOME-DSK-CHR": 10 });
    const t0 = new Date("2026-12-11T12:00:00Z");

    const res = await engine.reserve({
      idempotencyKey: "EXP-KEY-1",
      sku: "HOME-DSK-CHR",
      userId: "U1",
      quantity: 6,
      ttlSeconds: 300,
      now: t0
    });
    expect(engine.getAvailable("HOME-DSK-CHR", t0)).toBe(4);

    // After 301 seconds, reservation expires and stock is recovered
    const tAfterExpiry = new Date("2026-12-11T12:05:01Z");
    expect(engine.getAvailable("HOME-DSK-CHR", tAfterExpiry)).toBe(10);
    await expect(engine.commit(res.id, tAfterExpiry)).rejects.toThrow(/EXPIRED/i);

    // Step budget guardrail aborts runaway workflow cleanly
    const tightAgent = new StatefulCommerceAgent({ maxSteps: 1, approvalThresholdAmount: 500 });
    const failedWf = tightAgent.startDisputeWorkflow({
      workflowId: "WF-BUDGET",
      orderId: "ORD-3",
      sku: "HOME-DSK-CHR",
      refundAmount: 59
    });
    expect(failedWf.status).toBe("FAILED");
    expect(failedWf.history.at(-1)).toMatch(/Step budget exceeded/i);
  });
});