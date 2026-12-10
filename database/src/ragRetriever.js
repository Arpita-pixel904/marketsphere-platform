// pgvector-compatible 16-dim deterministic embedding & hybrid similarity + metadata retrieval

const DOMAIN_TERMS = [
  "wireless", "headphones", "anc", "battery", "audio",
  "desk", "mat", "ergonomic", "standing", "office",
  "return", "refund", "window", "warranty", "shipping", "policy"
];

export function embedText16(text) {
  const lower = String(text || "").toLowerCase();
  const vec = DOMAIN_TERMS.map((term) => (lower.includes(term) ? 1.0 : 0.0));
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  return norm === 0 ? vec : vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(vecA, vecB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export class HybridRagStore {
  constructor() {
    this.chunks = [];
    this.seedDefaults();
  }

  seedDefaults() {
    const docs = [
      {
        id: "CHK-01",
        sourceType: "product_spec",
        sellerId: "SEL-01",
        productId: "MS-101",
        category: "Electronics",
        title: "AeroPulse ANC Wireless Headphones Spec Sheet",
        content: "Wireless ANC headphones with 40-hour battery life, multipoint audio, and 1-year warranty."
      },
      {
        id: "CHK-02",
        sourceType: "product_spec",
        sellerId: "SEL-02",
        productId: "MS-102",
        category: "Home & Office",
        title: "ErgoLift Standing Desk Mat Spec Sheet",
        content: "High-density ergonomic anti-fatigue standing desk mat for home and office workstations."
      },
      {
        id: "CHK-03",
        sourceType: "return_policy",
        sellerId: null,
        productId: null,
        category: null,
        title: "MarketSphere 14-Day Return & Refund Policy",
        content: "Items may be returned within a 14-day return window for a full refund if unused with original packaging."
      }
    ];

    docs.forEach((d) => this.upsertChunk(d));
  }

  upsertChunk(doc) {
    if (!doc.id || !doc.title || !doc.content) {
      throw new Error("Invalid document chunk: id, title, and content are required");
    }
    const record = {
      ...doc,
      embedding: embedText16(`${doc.title} ${doc.content}`)
    };
    this.chunks = this.chunks.filter((c) => c.id !== doc.id);
    this.chunks.push(record);
    return record;
  }

  retrieve({ query, category, sellerId, topK = 2, minScore = 0.25 }) {
    if (!query || !String(query).trim()) {
      throw new Error("Query string cannot be empty");
    }

    const queryVec = embedText16(query);

    const scored = this.chunks
      .filter((chunk) => {
        if (category && chunk.category !== category) return false;
        // Enforce seller isolation when sellerId filter is provided (allow global policies where sellerId is null)
        if (sellerId && chunk.sellerId !== null && chunk.sellerId !== sellerId) return false;
        return true;
      })
      .map((chunk) => ({
        chunkId: chunk.id,
        sourceType: chunk.sourceType,
        productId: chunk.productId,
        sellerId: chunk.sellerId,
        title: chunk.title,
        snippet: chunk.content,
        score: Number(cosineSimilarity(queryVec, chunk.embedding).toFixed(4))
      }))
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    if (scored.length === 0) {
      return {
        results: [],
        fallbackNotice: "No high-confidence catalog or policy documents matched; answer abstained to prevent hallucination."
      };
    }

    return { results: scored, fallbackNotice: null };
  }
}