import { CommerceDatabaseEngine } from "../src/dbEngine.js";
import { HybridRagStore } from "../src/ragRetriever.js";

describe("Assessment 03: Commerce Database Schema, Ledger & pgvector Hybrid RAG", () => {
  test("1. Main success path: append stock ledger, reserve inventory, expire reservation, and retrieve grounded RAG citations", () => {
    const db = new CommerceDatabaseEngine();
    const t0 = new Date("2026-12-11T10:00:00Z");

    expect(db.getAvailableStock("TECH-ANC-BLK", t0)).toBe(25);

    db.createReservation({
      id: "RES-01",
      sku: "TECH-ANC-BLK",
      warehouseId: "WH-PUNE-01",
      userId: "USR-01",
      quantity: 5,
      ttlMinutes: 15,
      now: t0
    });
    expect(db.getAvailableStock("TECH-ANC-BLK", t0)).toBe(20);

    // After 16 minutes, reservation expires and stock becomes available again
    const tExpired = new Date("2026-12-11T10:16:00Z");
    expect(db.getAvailableStock("TECH-ANC-BLK", tExpired)).toBe(25);

    const rag = new HybridRagStore();
    const searchRes = rag.retrieve({
      query: "wireless ANC headphones battery life",
      category: "Electronics",
      topK: 2
    });
    expect(searchRes.fallbackNotice).toBeNull();
    expect(searchRes.results[0].productId).toBe("MS-101");
    expect(searchRes.results[0].score).toBeGreaterThan(0.5);
  });

  test("2. Invalid input handling: rejects zero/negative ledger deltas and empty RAG queries", () => {
    const db = new CommerceDatabaseEngine();
    expect(() =>
      db.appendStockLedger({
        sku: "TECH-ANC-BLK",
        warehouseId: "WH-PUNE-01",
        deltaQty: 0,
        reason: "RESTOCK"
      })
    ).toThrow(/Constraint violation/i);

    const rag = new HybridRagStore();
    expect(() => rag.retrieve({ query: "   " })).toThrow(/Query string cannot be empty/i);
  });

  test("3. Authorization boundary: blocks cross-seller stock ledger mutations and isolates seller RAG chunks", () => {
    const db = new CommerceDatabaseEngine();
    expect(() =>
      db.appendStockLedger({
        sku: "TECH-ANC-BLK",
        warehouseId: "WH-PUNE-01",
        deltaQty: 10,
        reason: "RESTOCK",
        sellerContextId: "SEL-02" // SEL-02 trying to mutate SEL-01's SKU
      })
    ).toThrow(/Authorization violation/i);

    const rag = new HybridRagStore();
    const isolated = rag.retrieve({
      query: "wireless headphones",
      sellerId: "SEL-02"
    });
    expect(isolated.results).toHaveLength(0);
  });

  test("4. Failure path: low-confidence RAG query triggers safe abstention instead of hallucination", () => {
    const rag = new HybridRagStore();
    const res = rag.retrieve({ query: "quantum spaceship fusion reactor" });
    expect(res.results).toHaveLength(0);
    expect(res.fallbackNotice).toMatch(/abstained to prevent hallucination/i);
  });
});