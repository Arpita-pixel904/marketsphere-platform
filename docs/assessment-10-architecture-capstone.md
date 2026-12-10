# Assessment 10: System Architecture, Multi-Vendor Saga & Capstone Integration

## Overview
This module unifies **MarketSphere**'s commerce, inventory, payment, fulfillment, and AI services through an **Event-Driven Multi-Vendor Order Saga Orchestrator** and a **Tenant-Scoped Capstone Order Concierge** (`capstone_orchestrator/`).

## End-to-End Architecture Topology
```text
[Next.js Storefront & Copilot] ---> [Express API & Security Gateway]
                                           |
             +-----------------------------+-----------------------------+
             |                             |                             |
             v                             v                             v
[Multi-Vendor Saga Orchestrator]  [FastAPI Retrieval & Recs]   [MCP Payment & Shipping]
             |                             |                             |
             v                             v                             v
[PostgreSQL + Append-Only Ledger] [pgvector HNSW Knowledge]    [Ops Evals & FinOps Guard]