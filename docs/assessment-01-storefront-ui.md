# Assessment 01: Marketplace Storefront, Seller UI & AI Assistant

## Overview
This module implements the responsive frontend interface for **MarketSphere**, a multi-vendor commerce, inventory, and order management platform. It provides dedicated workflows for **Customers** (discovery, search/filter, product details, cart, checkout, order tracking), **Sellers** (catalog and inventory management), and **Marketplace Admins** (platform metrics), alongside an integrated **AI Shopping & Catalog Assistant**.

## Architecture & Key Design Decisions
- **Framework & Styling:** Built with Next.js (App Router), TypeScript, and Tailwind CSS for modular routing and responsive mobile-to-desktop layouts.
- **Form Validation:** Uses `zod` schemas on both client forms and API boundaries to validate checkout inputs and seller product submissions without leaking raw stack traces.
- **Role-Aware UI Boundaries:** Separates Customer, Seller, and Admin views while enforcing role checks before allowing catalog or inventory mutations.
- **AI User Experience & Resilience:**
  - Implemented a streaming contextual assistant (`/api/assistant`) with `AbortController` cancellation support and conversation history.
  - Responses grounded in marketplace catalog or policy records display explicit source citations and allow users to submit helpfulness feedback.
  - **Fail-Safe Design:** When the LLM provider is unconfigured or unavailable, the assistant degrades gracefully to an offline notice without blocking core storefront or seller workflows.

## Setup & Local Execution

1. **Navigate to the frontend directory:**
   ```bash
   cd frontend