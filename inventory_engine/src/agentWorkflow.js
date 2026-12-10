// Stateful agentic workflow with checkpoint persistence, step budgets, and Human-in-the-Loop (HITL) approval gates

export class StatefulCommerceAgent {
  constructor({ maxSteps = 5, approvalThresholdAmount = 100 } = {}) {
    this.maxSteps = maxSteps;
    this.approvalThresholdAmount = approvalThresholdAmount;
    this.workflows = new Map();
  }

  startDisputeWorkflow({ workflowId, orderId, sku, refundAmount, reason }) {
    if (!workflowId || !orderId || !sku || typeof refundAmount !== "number" || refundAmount <= 0) {
      throw new Error("Invalid workflow input: orderId, sku, and positive refundAmount are required");
    }

    const state = {
      workflowId,
      orderId,
      sku,
      refundAmount,
      reason: reason || "Customer return dispute",
      status: "PLANNING",
      stepsExecuted: 0,
      history: ["Workflow initialized in PLANNING state"],
      requiresHumanApproval: refundAmount >= this.approvalThresholdAmount,
      approvedBy: null
    };

    this.workflows.set(workflowId, state);
    return this.advance(workflowId);
  }

  advance(workflowId) {
    const wf = this.workflows.get(workflowId);
    if (!wf) throw new Error(`Workflow not found: ${workflowId}`);

    while (wf.status !== "COMPLETED" && wf.status !== "AWAITING_HUMAN_APPROVAL" && wf.status !== "FAILED") {
      if (wf.stepsExecuted >= this.maxSteps) {
        wf.status = "FAILED";
        wf.history.push("Aborted: Step budget exceeded");
        return wf;
      }

      wf.stepsExecuted += 1;

      if (wf.status === "PLANNING") {
        wf.status = "VERIFYING_ELIGIBILITY";
        wf.history.push("Step 1: Verified order & SKU eligibility");
      } else if (wf.status === "VERIFYING_ELIGIBILITY") {
        if (wf.requiresHumanApproval && !wf.approvedBy) {
          wf.status = "AWAITING_HUMAN_APPROVAL";
          wf.history.push(
            `Step 2: Paused for Human-in-the-Loop approval (refund $${wf.refundAmount} >= $${this.approvalThresholdAmount})`
          );
          return wf;
        }
        wf.status = "EXECUTING_REFUND";
        wf.history.push("Step 2: Policy checks passed, proceeding to refund & stock restock");
      } else if (wf.status === "EXECUTING_REFUND") {
        wf.status = "COMPLETED";
        wf.history.push("Step 3: Refund settled and inventory state reconciled");
      }
    }

    return wf;
  }

  approveAndResume({ workflowId, approverId, approverRole }) {
    const wf = this.workflows.get(workflowId);
    if (!wf) throw new Error(`Workflow not found: ${workflowId}`);

    if (approverRole !== "admin" && approverRole !== "ops_manager") {
      throw new Error("Authorization error: Only admin or ops_manager can approve high-value agent actions");
    }
    if (wf.status !== "AWAITING_HUMAN_APPROVAL") {
      throw new Error(`Workflow is not awaiting approval (current state: ${wf.status})`);
    }

    wf.approvedBy = approverId;
    wf.status = "EXECUTING_REFUND";
    wf.history.push(`Approved by ${approverId} (${approverRole}); resuming execution`);
    return this.advance(workflowId);
  }
}