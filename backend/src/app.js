import express from "express";
import cors from "cors";
import sellersRouter from "./routes/sellers.js";
import catalogRouter from "./routes/catalog.js";
import ordersRouter from "./routes/orders.js";
import aiRouter from "./routes/ai.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "marketsphere-backend" });
});

app.use("/api/sellers", sellersRouter);
app.use("/api/products", catalogRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/ai", aiRouter);

// Global error boundary without exposing internal stack traces
app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Malformed JSON payload" });
  }
  return res.status(500).json({ error: "Internal server error" });
});

export default app;