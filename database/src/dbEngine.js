// Relational constraint, append-only stock ledger, and active reservation calculator

export class CommerceDatabaseEngine {
  constructor() {
    this.sellers = new Map([
      ["SEL-01", { id: "SEL-01", businessName: "VoltEdge Audio", status: "approved" }],
      ["SEL-02", { id: "SEL-02", businessName: "NordicWork Studio", status: "approved" }]
    ]);
    this.warehouses = new Map([
      ["WH-PUNE-01", { id: "WH-PUNE-01", sellerId: "SEL-01", city: "Pune" }],
      ["WH-BLR-01", { id: "WH-BLR-01", sellerId: "SEL-02", city: "Bengaluru" }]
    ]);
    this.products = new Map([
      ["MS-101", { id: "MS-101", sellerId: "SEL-01", name: "AeroPulse ANC Headphones", category: "Electronics" }],
      ["MS-102", { id: "MS-102", sellerId: "SEL-02", name: "ErgoLift Standing Desk Mat", category: "Home & Office" }]
    ]);
    this.skus = new Map([
      ["TECH-ANC-BLK", { sku: "TECH-ANC-BLK", productId: "MS-101", unitPrice: 149.99 }],
      ["HOME-DSK-CHR", { sku: "HOME-DSK-CHR", productId: "MS-102", unitPrice: 59.0 }]
    ]);
    this.stockLedger = [
      { id: 1, sku: "TECH-ANC-BLK", warehouseId: "WH-PUNE-01", deltaQty: 25, reason: "INITIAL_STOCK" },
      { id: 2, sku: "HOME-DSK-CHR", warehouseId: "WH-BLR-01", deltaQty: 15, reason: "INITIAL_STOCK" }
    ];
    this.reservations = [];
  }

  getAvailableStock(sku, now = new Date()) {
    if (!this.skus.has(sku)) {
      throw new Error(`Foreign key violation: SKU ${sku} does not exist`);
    }
    const onHand = this.stockLedger
      .filter((entry) => entry.sku === sku)
      .reduce((sum, entry) => sum + entry.deltaQty, 0);

    const activeReserved = this.reservations
      .filter((r) => r.sku === sku && r.status === "ACTIVE" && new Date(r.expiresAt) > now)
      .reduce((sum, r) => sum + r.quantity, 0);

    return onHand - activeReserved;
  }

  appendStockLedger({ sku, warehouseId, deltaQty, reason, sellerContextId }) {
    const skuRow = this.skus.get(sku);
    const whRow = this.warehouses.get(warehouseId);
    if (!skuRow || !whRow) {
      throw new Error("Foreign key violation: Invalid SKU or Warehouse ID");
    }
    const product = this.products.get(skuRow.productId);
    if (sellerContextId && product.sellerId !== sellerContextId) {
      throw new Error("Authorization violation: Seller cannot modify another seller's ledger");
    }
    if (!Number.isInteger(deltaQty) || deltaQty === 0) {
      throw new Error("Constraint violation: delta_qty must be a non-zero integer");
    }

    const currentAvailable = this.getAvailableStock(sku);
    if (currentAvailable + deltaQty < 0) {
      throw new Error("Inventory invariant violation: Resulting stock cannot be negative");
    }

    const entry = {
      id: this.stockLedger.length + 1,
      sku,
      warehouseId,
      deltaQty,
      reason
    };
    this.stockLedger.push(entry);
    return entry;
  }

  createReservation({ id, sku, warehouseId, userId, quantity, ttlMinutes = 15, now = new Date() }) {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error("Constraint violation: Reservation quantity must be > 0");
    }
    const available = this.getAvailableStock(sku, now);
    if (available < quantity) {
      throw new Error(`Insufficient available stock for ${sku}: requested ${quantity}, available ${available}`);
    }

    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();
    const reservation = { id, sku, warehouseId, userId, quantity, status: "ACTIVE", expiresAt };
    this.reservations.push(reservation);
    return reservation;
  }
}