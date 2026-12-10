# Assessment 05: Python Pricing & Feed Engine + AI Knowledge Pipeline

## Overview
This module implements the Python commerce computation and data ingestion layer for **MarketSphere**, handling promotional discounts, category-based marketplace commissions, seller net payouts, idempotent bulk CSV feed ingestion with row-level quarantine, and incremental **AI Knowledge Pipeline** synchronization.

## Architecture & Key Design Decisions
- **Exact Monetary Precision (`pricing_engine.py`):** Uses Python's `Decimal` with `ROUND_HALF_UP` to compute promotional caps/minimums, category commission splits, and net seller payouts without floating-point rounding drift.
- **Idempotent Feed Ingestion & Quarantine (`feed_processor.py`):**
  - Validates seller ownership (`seller_id` isolation), categories, positive pricing, and non-negative inventory per CSV row.
  - Quarantines malformed or unauthorized rows with line-level diagnostics while allowing valid rows to ingest cleanly.
  - Uses SHA-256 content hashes to skip unchanged rows on repeated feed runs.
- **AI Data & Knowledge Pipeline (`knowledge_pipeline.py`):**
  - Chunks active catalog descriptions, generates normalized keyword-vector embeddings, skips unchanged documents via SHA-256 hashes, and automatically retires vector chunks for discontinued SKUs.

## Verification & Automated Tests
```bash
cd pricing_feed_engine
python -m unittest discover -s tests -v