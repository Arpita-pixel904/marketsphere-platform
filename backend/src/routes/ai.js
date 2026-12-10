import { Router } from "express";
import { aiOrchestrateSchema } from "../validators/schemas.js";
import { runCommerceOrchestration } from "../services/llmOrchestrator.js";

const router = Router();

router.post("/orchestrate", async (req, res) => {
  const parsed = aiOrchestrateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid AI orchestration request",
      details: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    });
  }

  const result = await runCommerceOrchestration(parsed.data);
  return res.status(200).json(result);
});

export default router;