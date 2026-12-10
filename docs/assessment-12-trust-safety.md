# Assessment 12: Marketplace Trust & Safety, Moderation & AI Content Guard

## Overview
This module implements the **Trust, Safety & Compliance Layer** (`trust_safety/`) for **MarketSphere**, protecting buyers and compliant vendors against counterfeit listings, off-platform payment redirection, unverified review manipulation, and unsafe user-generated content.

## Architecture & Key Design Decisions
- **Verified-Purchase Review Gate (`moderationEngine.js`):** Ensures only buyers with a confirmed delivery record (`buyerId:sku`) can submit product reviews, preventing review-bombing and fake ratings.
- **AI Content & Policy Guard (`aiContentGuard.js`):**
  - Detects prohibited counterfeit terms, off-platform checkout bypass links, and leaked phone/email contact details before listings or reviews go live.
  - Falls back deterministically to regex policy rules if the ML safety classifier times out (`fallbackUsed: true`).
- **Seller Trust Scoring & Moderator Escalation:** Automatically deducts seller trust points upon policy violations, quarantines flagged items, and restricts appeal resolutions strictly to `admin` or `trust_moderator` roles.

## Verification & Automated Tests
```bash
cd trust_safety
npm install
npm test