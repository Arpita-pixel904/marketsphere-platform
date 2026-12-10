# Assessment 11: Analytics, Seller Settlement Ledger & AI Demand Forecasting

## Overview
This module implements the financial reconciliation and predictive inventory intelligence layer (`analytics_settlement/`) for **MarketSphere**, computing idempotent per-seller net payouts alongside weighted moving-average SKU demand forecasting and stockout risk alerts.

## Architecture & Key Design Decisions
- **Idempotent Seller Settlement Ledger (`settlementEngine.js`):**
  - Reconciles `ORDER_SALE` credits and `RETURN_REFUND` clawbacks with category commission adjustments while deduplicating repeated ledger event IDs.
  - Enforces strict seller-level tenant boundaries so vendors can only view their own settlement statements.
- **AI Demand Forecasting & Cold-Start Fallback (`demandForecaster.js`):**
  - Uses recency-weighted moving averages to estimate daily sales velocity, days-of-cover, reorder points, and stockout risk (`LOW`, `MEDIUM`, `HIGH`).
  - Automatically falls back to a safe `cold_start_baseline` model when a newly listed SKU has fewer than 3 days of sales history.

## Verification & Automated Tests
```bash
cd analytics_settlement
npm install
npm test