import { z } from "zod";
import { inspectMarketplaceContent } from "./aiContentGuard.js";

const reviewSchema = z.object({
  reviewId: z.string().trim().min(3),
  buyerId: z.string().trim().min(3),
  sellerId: z.string().trim().min(3),
  sku: z.string().trim().min(3),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1000)
});

const listingAuditSchema = z.object({
  listingId: z.string().trim().min(3),
  sellerId: z.string().trim().min(3),
  title: z.string().trim().min(3),
  description: z.string().trim().min(5)
});

export class MarketplaceTrustSafetyEngine {
  constructor() {
    // Set of "buyerId:sku" pairs representing delivered verified orders
    this.verifiedPurchases = new Set();
    this.reviews = new Map();
    this.quarantinedItems = new Map();
    this.sellerTrustScores = new Map();
  }

  registerVerifiedDelivery({ buyerId, sku }) {
    this.verifiedPurchases.add(`${buyerId}:${sku}`);
  }

  getSellerTrustScore(sellerId) {
    return this.sellerTrustScores.get(sellerId) ?? 100;
  }

  _adjustSellerTrust(sellerId, delta) {
    const next = Math.max(0, Math.min(100, this.getSellerTrustScore(sellerId) + delta));
    this.sellerTrustScores.set(sellerId, next);
    return next;
  }

  submitVerifiedReview(rawReview) {
    const parsed = reviewSchema.safeParse(rawReview);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const rev = parsed.data;
    if (!this.verifiedPurchases.has(`${rev.buyerId}:${rev.sku}`)) {
      throw new Error("Authorization error: Only verified purchasers can submit product reviews");
    }

    const safety = inspectMarketplaceContent(rev.comment);
    if (!safety.allowed) {
      this.quarantinedItems.set(rev.reviewId, {
        itemId: rev.reviewId,
        type: "REVIEW",
        sellerId: rev.sellerId,
        status: "QUARANTINED",
        flags: safety.flags
      });
      return {
        published: false,
        status: "QUARANTINED",
        flags: safety.flags
      };
    }

    this.reviews.set(rev.reviewId, { ...rev, status: "PUBLISHED" });
    return {
      published: true,
      status: "PUBLISHED",
      reviewId: rev.reviewId
    };
  }

  auditSellerListing(rawListing, options = {}) {
    const parsed = listingAuditSchema.safeParse(rawListing);
    if (!parsed.success) {
      throw new Error(
        `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`
      );
    }

    const listing = parsed.data;
    const combinedText = `${listing.title} ${listing.description}`;
    const safety = inspectMarketplaceContent(combinedText, options);

    if (!safety.allowed) {
      const updatedTrust = this._adjustSellerTrust(listing.sellerId, -15);
      this.quarantinedItems.set(listing.listingId, {
        itemId: listing.listingId,
        type: "LISTING",
        sellerId: listing.sellerId,
        status: "QUARANTINED",
        flags: safety.flags
      });
      return {
        approved: false,
        status: "QUARANTINED",
        flags: safety.flags,
        sellerTrustScore: updatedTrust,
        fallbackUsed: safety.fallbackUsed
      };
    }

    return {
      approved: true,
      status: "APPROVED",
      sellerTrustScore: this.getSellerTrustScore(listing.sellerId),
      fallbackUsed: safety.fallbackUsed
    };
  }

  resolveQuarantinedItem({ itemId, decision, moderator }) {
    if (!moderator || (moderator.role !== "admin" && moderator.role !== "trust_moderator")) {
      throw new Error("Authorization error: Only admin or trust_moderator can resolve quarantined items");
    }
    const item = this.quarantinedItems.get(itemId);
    if (!item) {
      throw new Error(`Quarantined item not found: ${itemId}`);
    }
    if (decision !== "REINSTATE" && decision !== "PERMANENT_BAN") {
      throw new Error("Validation error: Decision must be REINSTATE or PERMANENT_BAN");
    }

    item.status = decision === "REINSTATE" ? "REINSTATED" : "BANNED";
    item.resolvedBy = moderator.id;
    return item;
  }
}