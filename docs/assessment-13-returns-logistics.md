# Assessment 13: Returns, Refunds, Reverse Logistics & AI Dispute Triage

## Overview
This module implements the post-purchase **Returns, Refunds & Reverse Logistics Engine** (`returns_logistics/`) for **MarketSphere**, automating RMA eligibility checks, AI-driven return triage, warehouse quality-control (QC) inspections, and inventory restocking.

## Architecture & Key Design Decisions
- **RMA Policy & State Machine (`rmaEngine.js`):**
  - Enforces the 14-day post-delivery return window and blocks non-returnable categories (`Perishables`, `Personal Hygiene`, `Digital Gift Cards`).
  - Tracks explicit states (`PICKUP_SCHEDULED` -> `REFUND_APPROVED` or `INSPECTION_REJECTED`) and automatically restocks intact returned SKUs (`NO_LONGER_NEEDED`, `WRONG_ITEM_SENT`).
- **AI Return Triage & Safe Fallback (`aiReturnTriage.js`):**
  - Routes trusted low-value transit-damage claims to `FAST_TRACK_REFUND`, flags high-frequency returners for `MANUAL_FRAUD_REVIEW`, and falls back deterministically to `WAREHOUSE_INSPECTION` if the AI triage model times out.
- **Ownership & Vendor Isolation:** Restricts RMA creation strictly to the verified order buyer and restricts warehouse QC sign-off to the fulfilling seller or platform admin.

## Verification & Automated Tests
```bash
cd returns_logistics
npm install
npm test