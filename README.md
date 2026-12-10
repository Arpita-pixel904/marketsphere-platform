# MarketSphere — Multi-Vendor Commerce, Inventory & Order Platform

MarketSphere is an end-to-end multi-vendor e-commerce, real-time inventory reservation, and AI-assisted commerce engineering platform.

## Repository Structure
- `frontend/` — Next.js (App Router), TypeScript, and Tailwind CSS storefront, seller/admin dashboards, and streaming AI Copilot.
- `backend/` — Modular Express.js (ES Modules) REST APIs and schema-validated LLM orchestration service.
- `database/` — Normalized PostgreSQL commerce schema migrations, append-only stock ledger, and `pgvector` hybrid RAG retrieval.
- `docs/` — Assessment-level architecture notes, design decisions, and verification guides.

## Completed Assessments
- **Assessment 01:** Marketplace storefront, seller & admin dashboards, Zod form validation, and fail-safe AI Copilot (`docs/assessment-01-storefront-ui.md`).
- **Assessment 02:** Multi-vendor commerce REST APIs and resilient LLM orchestration (`docs/assessment-02-backend-apis.md`).
- **Assessment 03:** Normalized commerce database schema, append-only stock ledger, and `pgvector` hybrid RAG retrieval (`docs/assessment-03-database-rag.md`).
- **Assessment 04:** Marketplace security, tenant isolation, rate limiting, and AI prompt-injection guardrails (`docs/assessment-04-security.md`).
- **Assessment 05:** Python pricing & bulk feed engine with incremental AI knowledge pipeline (`docs/assessment-05-pricing-feed.md`).
- **Assessment 06:** FastAPI product recommendation and semantic retrieval service (`docs/assessment-06-fastapi-recommendation.md`).
- **Assessment 07:** Concurrency-safe inventory reservation engine and stateful HITL agentic workflow (`docs/assessment-07-inventory-agent.md`).
- **Assessment 08:** Third-party commerce integrations, signed webhooks, and MCP tool calling (`docs/assessment-08-integrations-mcp.md`).
- **Assessment 09:** Automated CI/CD pipeline, production Docker Compose, AI eval quality gates, observability & FinOps (`docs/assessment-09-ops-evals-cicd.md`).
- **Assessment 10:** End-to-end system architecture, multi-vendor order saga orchestration, and Capstone integration (`docs/assessment-10-architecture-capstone.md`).
- **Assessment 11:** Analytics, seller settlement payout ledger, and AI demand forecasting (`docs/assessment-11-analytics-settlement.md`).
- **Assessment 12:** Marketplace trust & safety, verified-purchase moderation, and AI content guard (`docs/assessment-12-trust-safety.md`).
- **Assessment 13:** Returns, refunds, reverse logistics, and AI dispute triage (`docs/assessment-13-returns-logistics.md`).
- **Assessment 14:** Multi-currency tax, cross-border compliance, and AI HS-code classifier (`docs/assessment-14-tax-compliance.md`).
- **Assessment 15:** Multi-channel notifications, seller webhooks, and AI customer support copilot (`docs/assessment-15-notifications-copilot.md`).

## Quick Start
```bash
# Frontend
cd frontend && npm install && npm run dev

# Backend API
cd backend && npm install && npm test

# Database & RAG Engine
cd database && npm install && npm test

# Security & AI Guardrails
cd security && npm install && npm test

# Python Pricing & Feed Engine
cd pricing_feed_engine && python -m unittest discover -s tests -v

# FastAPI Recommendation Service
cd recommendation_service && pip install -r requirements.txt && python -m unittest discover -s tests -v

# Inventory Reservation & HITL Agent
cd inventory_engine && npm install && npm test

# Third-Party Integrations & MCP Server
cd integrations_mcp && npm install && npm test

# AI Evals, Observability & FinOps
cd ops_evals && npm install && npm test

# Capstone Multi-Vendor Saga Orchestrator
cd capstone_orchestrator && npm install && npm test

# Analytics, Settlement Ledger & AI Demand Forecasting
cd analytics_settlement && npm install && npm test

# Marketplace Trust & Safety
cd trust_safety && npm install && npm test

# Returns, Refunds & Reverse Logistics
cd returns_logistics && npm install && npm test

# Tax & Cross-Border Compliance
cd tax_compliance && npm install && npm test

# Multi-Channel Notifications & AI Support Copilot
cd notifications_copilot && npm install && npm test