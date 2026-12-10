# Assessment 03: Commerce Database Model & pgvector RAG Retrieval

## Overview
This module defines the normalized relational database schema for **MarketSphere** (`sellers`, `warehouses`, `products`, `skus`, `stock_ledger`, `stock_reservations`, `orders`, `order_items`) alongside a **`pgvector` hybrid retrieval pipeline** for grounded product specification and return policy search.

## Architecture & Key Design Decisions
- **Append-Only Stock Ledger (`stock_ledger`):** Available stock is computed deterministically as `SUM(delta_qty)` minus active non-expired rows in `stock_reservations`, preventing silent inventory drift and providing full auditability.
- **Relational Integrity & Indexing:** Enforces foreign keys, non-negative price/quantity check constraints, and composite indexes on `(seller_id, category)`, `(sku, warehouse_id)`, and `(sku, status, expires_at)`.
- **pgvector Semantic & Metadata Retrieval (`002_pgvector_embeddings.sql`):**
  - Stores normalized vector embeddings with an `HNSW` cosine distance index (`vector_cosine_ops`).
  - Combines cosine similarity scoring with metadata filters (`category`, `seller_id`, `source_type`) to enforce tenant isolation and prevent cross-seller leakage.
  - **Abstention Guardrail:** Queries below the similarity threshold return an explicit fallback notice instead of ungrounded answers.

## Verification & Automated Tests
```bash
cd database
npm install
npm test