// Concurrency-safe inventory reservation engine with per-SKU mutex locks, TTL expiry, and idempotency

export class InventoryReservationEngine {
  constructor(initialStock = {}) {
    this.onHand = new Map(Object.entries(initialStock));
    this.reservations = new Map();
    this.idempotencyCache = new Map();
    this.skuLocks = new Map();
  }

  // Serializes concurrent operations per SKU to prevent overselling race conditions
  async _withSkuLock(sku, fn) {
    const previous = this.skuLocks.get(sku) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    this.skuLocks.set(sku, previous.then(() => current));

    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  sweepExpired(now = new Date()) {
    let expiredCount = 0;
    for (const res of this.reservations.values()) {
      if (res.status === "ACTIVE" && new Date(res.expiresAt) <= now) {
        res.status = "EXPIRED";
        expiredCount += 1;
      }
    }
    return expiredCount;
  }

  getAvailable(sku, now = new Date()) {
    if (!this.onHand.has(sku)) {
      throw new Error(`Unknown SKU: ${sku}`);
    }
    this.sweepExpired(now);
    const total = this.onHand.get(sku);
    let activeHold = 0;
    for (const res of this.reservations.values()) {
      if (res.sku === sku && res.status === "ACTIVE") {
        activeHold += res.quantity;
      }
    }
    return total - activeHold;
  }

  async reserve({ idempotencyKey, sku, userId, quantity, ttlSeconds = 900, now = new Date() }) {
    if (!idempotencyKey || !sku || !userId) {
      throw new Error("Validation error: idempotencyKey, sku, and userId are required");
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error("Validation error: quantity must be a positive integer");
    }

    if (this.idempotencyCache.has(idempotencyKey)) {
      return this.idempotencyCache.get(idempotencyKey);
    }

    return this._withSkuLock(sku, async () => {
      if (this.idempotencyCache.has(idempotencyKey)) {
        return this.idempotencyCache.get(idempotencyKey);
      }

      // Yield microtask to realistically exercise concurrent callers competing on the lock
      await Promise.resolve();

      const available = this.getAvailable(sku, now);
      if (available < quantity) {
        throw new Error(`Insufficient stock for ${sku}: requested ${quantity}, available ${available}`);
      }

      const reservation = {
        id: `RES-${this.reservations.size + 1}`,
        sku,
        userId,
        quantity,
        status: "ACTIVE",
        expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString()
      };

      this.reservations.set(reservation.id, reservation);
      this.idempotencyCache.set(idempotencyKey, reservation);
      return reservation;
    });
  }

  async commit(reservationId, now = new Date()) {
    const res = this.reservations.get(reservationId);
    if (!res) throw new Error(`Reservation not found: ${reservationId}`);

    return this._withSkuLock(res.sku, async () => {
      this.sweepExpired(now);
      if (res.status === "COMMITTED") return res;
      if (res.status !== "ACTIVE") {
        throw new Error(`Cannot commit reservation in state ${res.status}`);
      }

      const currentOnHand = this.onHand.get(res.sku);
      if (currentOnHand < res.quantity) {
        throw new Error("Inventory invariant violation during commit");
      }

      this.onHand.set(res.sku, currentOnHand - res.quantity);
      res.status = "COMMITTED";
      return res;
    });
  }

  async release(reservationId) {
    const res = this.reservations.get(reservationId);
    if (!res) throw new Error(`Reservation not found: ${reservationId}`);

    return this._withSkuLock(res.sku, async () => {
      if (res.status === "ACTIVE") {
        res.status = "RELEASED";
      }
      return res;
    });
  }
}