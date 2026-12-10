# Assessment 06: FastAPI Recommendation & Semantic Retrieval Service

## Overview
This module implements the **FastAPI** recommendation and retrieval microservice (`recommendation_service/`) for **MarketSphere**, serving real-time personalized and similar-item product recommendations alongside hybrid semantic catalog search with explicit citation metadata and latency telemetry.

## Architecture & Key Design Decisions
- **Strict Pydantic v2 Contracts (`schemas.py`):** Validates incoming recommendation and retrieval payloads (`user_id`, `limit`, `query`) and formats validation failures cleanly (`HTTP 422`) without exposing raw stack traces.
- **Inventory-Aware & Seller-Scoped Ranking (`engine.py`):**
  - Excludes zero-stock SKUs (`MS-105`) from active recommendations to prevent checkout dead-ends.
  - Supports `seller_scope_id` filtering so tenant-scoped storefronts only retrieve and recommend authorized seller items.
- **Graceful Degradation:** When the embedding or ranking model times out (`simulate_model_timeout`), the service falls back deterministically to popular in-stock items (`popular_fallback`) with `fallback_used: true`.

## Setup & Automated Tests
```bash
cd recommendation_service
pip install -r requirements.txt
python -m unittest discover -s tests -v