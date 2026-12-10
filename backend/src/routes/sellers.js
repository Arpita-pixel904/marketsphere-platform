import { Router } from "express";
import { db } from "../store/memoryStore.js";
import { sellerOnboardingSchema } from "../validators/schemas.js";

const router = Router();

router.get("/", (_req, res) => {
  res.json({ sellers: db.sellers });
});

router.post("/", (req, res) => {
  const parsed = sellerOnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Validation failed",
      details: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    });
  }

  const newSeller = {
    id: `SEL-${String(db.sellers.length + 1).padStart(2, "0")}`,
    ...parsed.data,
    status: "approved",
    createdAt: new Date().toISOString()
  };
  db.sellers.push(newSeller);
  return res.status(201).json({ seller: newSeller });
});

export default router;