import { Router } from "express";
import { db } from "../store/memoryStore.js";
import { createProductSchema } from "../validators/schemas.js";

const router = Router();

router.get("/", (req, res) => {
  const { category, q } = req.query;
  let results = [...db.products];

  if (category) {
    results = results.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
  }
  if (q) {
    const query = String(q).toLowerCase();
    results = results.filter((p) => p.name.toLowerCase().includes(query));
  }
  res.json({ products: results });
});

router.post("/", (req, res) => {
  const role = req.headers["x-user-role"];
  if (role !== "seller" && role !== "admin") {
    return res.status(403).json({ error: "Forbidden: Seller or Admin role required" });
  }

  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid product payload",
      details: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    });
  }

  const sellerExists = db.sellers.some((s) => s.id === parsed.data.sellerId);
  if (!sellerExists) {
    return res.status(404).json({ error: "Seller not found" });
  }

  const product = {
    id: `MS-${200 + db.products.length}`,
    ...parsed.data
  };
  db.products.push(product);
  return res.status(201).json({ product });
});

export default router;