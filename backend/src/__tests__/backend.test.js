import request from "supertest";
import app from "../app.js";

describe("Assessment 02: MarketSphere Commerce Backend APIs & LLM Orchestration", () => {
  test("1. Main success path: onboard seller, list product with variants, add to cart, checkout, and request return", async () => {
    const sellerRes = await request(app).post("/api/sellers").send({
      businessName: "Apex Gear Co",
      contactEmail: "sales@apexgear.example",
      gstin: "27AABCA9999K1Z2"
    });
    expect(sellerRes.status).toBe(201);
    const sellerId = sellerRes.body.seller.id;

    const prodRes = await request(app)
      .post("/api/products")
      .set("x-user-role", "seller")
      .send({
        sellerId,
        name: "ProStream USB Microphone",
        category: "Electronics",
        basePrice: 89.99,
        variants: [{ sku: "MIC-USB-01", label: "Matte Black", price: 89.99, stock: 12 }]
      });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.body.product.id;

    const cartRes = await request(app).post("/api/orders/cart").send({
      userId: "USR-101",
      productId,
      sku: "MIC-USB-01",
      quantity: 2
    });
    expect(cartRes.status).toBe(200);

    const checkoutRes = await request(app).post("/api/orders/checkout").send({
      userId: "USR-101",
      customerName: "Arpita Gupta",
      shippingAddress: "204 Baner Road, Pune, Maharashtra 411045"
    });
    expect(checkoutRes.status).toBe(201);
    expect(checkoutRes.body.order.totalAmount).toBe(179.98);
    const orderId = checkoutRes.body.order.id;

    const returnRes = await request(app).post("/api/orders/returns").send({
      orderId,
      sku: "MIC-USB-01",
      reason: "Ordered duplicate unit by mistake"
    });
    expect(returnRes.status).toBe(201);
    expect(returnRes.body.returnRequest.status).toBe("REQUESTED");
  });

  test("2. Invalid input handling: rejects invalid seller/catalog payloads without stack traces", async () => {
    const res = await request(app).post("/api/sellers").send({
      businessName: "A",
      contactEmail: "invalid-email",
      gstin: "12"
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
    expect(res.body.stack).toBeUndefined();
  });

  test("3. Authorization boundary: blocks customer role from creating catalog products", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("x-user-role", "customer")
      .send({
        sellerId: "SEL-01",
        name: "Unauthorized Item",
        category: "Electronics",
        basePrice: 50,
        variants: [{ sku: "UNAUTH-01", label: "Default", price: 50, stock: 5 }]
      });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/Forbidden/i);
  });

  test("4. Failure path: LLM orchestration retries and returns schema-valid fallback on provider outage", async () => {
    const res = await request(app).post("/api/ai/orchestrate").send({
      task: "buyer_assist",
      prompt: "Compare wireless headphones stock",
      simulateProviderError: true
    });
    expect(res.status).toBe(200);
    expect(res.body.data.fallbackUsed).toBe(true);
    expect(Array.isArray(res.body.data.highlights)).toBe(true);
    expect(res.body.telemetry.attempts).toBeGreaterThanOrEqual(1);
  });
});