# Assessment 15: Multi-Channel Notifications, Seller Webhooks & AI Support Copilot

## Overview
This module implements the outbound event-delivery and post-purchase customer support layer (`notifications_copilot/`) for **MarketSphere**, providing idempotent multi-channel notifications (`EMAIL`, `SMS`, `PUSH`, seller `WEBHOOK`), Dead-Letter Queue (DLQ) retry resilience, and a PII-redacting **AI Customer Support Copilot**.

## Architecture & Key Design Decisions
- **Idempotent Multi-Channel Dispatcher (`notificationEngine.js`):**
  - Deduplicates outbound notification events by `eventId` so retries never spam buyers or duplicate seller webhook deliveries.
  - Retries transient channel outages and routes persistent failures to an inspectable `deadLetterQueue` (`QUEUED_IN_DLQ`).
- **Grounded AI Support Copilot & Escalation (`aiSupportCopilot.js`):**
  - Answers order-tracking questions using verified shipment records while redacting emails and phone numbers from user messages.
  - Blocks prompt-injection attempts and escalates complex disputes or LLM timeouts seamlessly to human support specialists (`ESCALATED_TO_HUMAN`).

## Verification & Automated Tests
```bash
cd notifications_copilot
npm install
npm test