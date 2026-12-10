# Assessment 14: Multi-Currency Tax, Cross-Border Compliance & HS-Code Classifier

## Overview
This module implements the **Tax & Cross-Border Trade Compliance Engine** (`tax_compliance/`) for **MarketSphere**, computing domestic GST splits (`CGST + SGST` vs. `IGST`), Delivered-Duty-Paid (DDP) international customs & VAT landed costs, and AI Harmonized System (HS) tariff classification.

## Architecture & Key Design Decisions
- **Multi-Regime Tax Engine (`taxEngine.js`):**
  - Automatically distinguishes intra-state (`CGST + SGST`) and inter-state (`IGST`) Indian GST transactions from cross-border DDP shipments (`customsDuty + importVat`).
  - Isolates per-seller tax ledger summaries so vendors can only export their own tax filings.
- **AI HS-Code Classifier & Embargo Guard (`aiCustomsGuard.js`):**
  - Maps product nomenclature to 6-digit HS tariff codes and duty rates, blocks exports to embargoed destinations, and falls back to conservative general-tariff rates (`9999.00`, 15% duty) when the AI classifier times out.

## Verification & Automated Tests
```bash
cd tax_compliance
npm install
npm test