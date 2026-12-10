import { Router } from "express";
import { db } from "../store/memoryStore.js";
import { cartItemSchema, checkoutSchema, returnRequestSchema } from "../validators/schemas.js";

const router = Router();

router.post("/cart", (req, res) => {
  const parsed = cartItemSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid cart item", details: parsed.error.issues });
  }

  const { userId, productId, sku, quantity } = parsed.data;
  const product = db.products.find((p) => p.id === productId);
  const variant = product?.variants.find((v) => v.sku === sku);

  if (!product || !variant) {
    return res.status(404).json({ error: "Product or SKU variant not found" });
  }
  if (variant.stock < quantity) {
    return res.status(409).json({ error: "Insufficient stock for requested quantity" });
  }

  const existing = db.carts.get(userId) || [];
  const filtered = existing.filter((i) => i.sku !== sku);
  filtered.push({ productId, productName: product.name, sku, price: variant.price, quantity });
  db.carts.set(userId, filtered);

  return res.status(200).json({ userId, items: filtered });
});

router.post("/checkout", (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid checkout details", details: parsed.error.issues });
  }

  const { userId, customerName, shippingAddress } = parsed.data;
  const items = db.carts.get(userId) || [];
  if (items.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }

  for (const item of items) {
    const prod = db.products.find((p) => p.id === item.productId);
    const variant = prod?.variants.find((v) => v.sku === item.sku);
    if (!variant || variant.stock < item.quantity) {
      return res.status(409).json({ error: `Insufficient stock for SKU ${item.sku}` });
    }
    variant.stock -= item.quantity;
  }

  const totalAmount = Number(
    items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
  );
  const order = {
    id: `ORD-${1000 + db.orders.length + 1}`,
    userId,
    customerName,
    shippingAddress,
    items,
    totalAmount,
    status: "CONFIRMED",
    createdAt: new Date().toISOString()
  };

  db.orders.push(order);
  db.carts.delete(userId);
  return res.status(201).json({ order });
});

router.get("/", (_req, res) => {
  res.json({ orders: db.orders });
});

router.post("/returns", (req, res) => {
  const parsed = returnRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid return request", details: parsed.error.issues });
  }

  const order = db.orders.find((o) => o.id === parsed.data.orderId);
  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  const lineItem = order.items.find((i) => i.sku === parsed.data.sku);
  if (!lineItem) {
    return res.status(400).json({ error: "SKU does not belong to this order" });
  }

  const returnRecord = {
    id: `RET-${500 + db.returns.length + 1}`,
    ...parsed.data,
    status: "REQUESTED",
    createdAt: new Date().toISOString()
  };
  db.returns.push(returnRecord);
  return res.status(201).json({ returnRequest: returnRecord });
});

export default router;