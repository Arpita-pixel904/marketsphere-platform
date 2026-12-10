# Assessment 09: Testing Strategy, CI/CD, AI Evals & FinOps

## Overview
This module completes **MarketSphere**'s production engineering lifecycle with an automated multi-service **GitHub Actions CI/CD pipeline** (`.github/workflows/ci-cd.yml`), a health-checked **Production Docker Compose stack** (`docker-compose.prod.yml`), and an **AI Evals, Observability & FinOps Engine** (`ops_evals/`).

## Architecture & Key Design Decisions
- **Automated Multi-Service CI/CD (`.github/workflows/ci-cd.yml`):** Executes unit, API, security, concurrency, and AI evaluation test suites across all 7 Node.js modules and 2 Python microservices before validating production compose readiness.
- **Golden Dataset AI Quality Gate (`aiEvalHarness.js`):** Evaluates groundedness, citation presence, abstention accuracy, and hallucination resistance, automatically blocking release deployment if pass rates regress below threshold.
- **Observability & FinOps Governance (`observabilityFinops.js`):** Tracks correlation IDs, P95 latency, error rates, and per-tenant LLM token costs, routing over-budget tenants to a deterministic cache-only fallback mode.

## Verification & Automated Tests
```bash
cd ops_evals
npm install
npm test