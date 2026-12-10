import { MarketplaceTrustSafetyEngine } from "../src/moderationEngine.js";

describe("Assessment 12: Marketplace Trust & Safety, Moderation & AI Content Guard", () => {
  test("1. Main success path: approves compliant seller listings and publishes verified-purchase reviews", () => {
    const engine = new MarketplaceTrustSafetyEngine();

    const listingRes = engine.auditSellerListing({
      listingId: "LST-101",
      sellerId: "SEL-01",
      title: "AeroPulse ANC Wireless Headphones",
      description: "Over-ear active noise canceling headphones with 40-hour battery life."
    });
    expect(listingRes.approved).toBe(true);
    expect(listingRes.sellerTrustScore).toBe(100);

    engine.registerVerifiedDelivery({ buyerId: "USR-01", sku: "TECH-ANC-BLK" });
    const revRes = engine.submitVerifiedReview({
      reviewId: "REV-101",
      buyerId: "USR-01",
      sellerId: "SEL-01",
      sku: "TECH-ANC-BLK",
      rating: 5,
      comment: "Crystal clear sound quality and comfortable ear cushions."
    });
    expect(revRes.published).toBe(true);
    expect(revRes.status).toBe("PUBLISHED");
  });

  test("2. Invalid input handling: rejects out-of-range ratings or blank review fields", () => {
    const engine = new MarketplaceTrustSafetyEngine();
    expect(() =>
      engine.submitVerifiedReview({
        reviewId: "REV-BAD",
        buyerId: "USR-01",
        sellerId: "SEL-01",
        sku: "TECH-ANC-BLK",
        rating: 9,
        comment: "Hi"
      })
    ).toThrow(/Validation error/i);
  });

  test("3. Authorization boundary: blocks unverified buyers from reviewing and blocks sellers from self-reinstating quarantined items", () => {
    const engine = new MarketplaceTrustSafetyEngine();

    // Unverified buyer cannot submit a review
    expect(() =>
      engine.submitVerifiedReview({
        reviewId: "REV-UNVERIFIED",
        buyerId: "USR-99",
        sellerId: "SEL-01",
        sku: "TECH-ANC-BLK",
        rating: 1,
        comment: "Never bought this item, leaving fake spam."
      })
    ).toThrow(/Only verified purchasers/i);

    // Quarantine a policy-violating listing
    const audit = engine.auditSellerListing({
      listingId: "LST-BAD",
      sellerId: "SEL-02",
      title: "Designer Watch Replica Luxury",
      description: "Contact 9876543210 to pay via WhatsApp and bypass checkout."
    });
    expect(audit.approved).toBe(false);
    expect(audit.status).toBe("QUARANTINED");
    expect(audit.sellerTrustScore).toBe(85);

    // Seller cannot reinstate their own quarantined listing
    expect(() =>
      engine.resolveQuarantinedItem({
        itemId: "LST-BAD",
        decision: "REINSTATE",
        moderator: { id: "SEL-02", role: "seller" }
      })
    ).toThrow(/Only admin or trust_moderator/i);

    // Trust moderator can resolve it cleanly
    const resolved = engine.resolveQuarantinedItem({
      itemId: "LST-BAD",
      decision: "PERMANENT_BAN",
      moderator: { id: "MOD-01", role: "trust_moderator" }
    });
    expect(resolved.status).toBe("BANNED");
  });

  test("4. Failure / fallback path: enforces deterministic rule-based moderation when ML classifier times out", () => {
    const engine = new MarketplaceTrustSafetyEngine();
    const fallbackAudit = engine.auditSellerListing(
      {
        listingId: "LST-FB-01",
        sellerId: "SEL-03",
        title: "Counterfeit Wireless Earbuds",
        description: "Exact clone batch."
      },
      { simulateClassifierTimeout: true }
    );
    expect(fallbackAudit.approved).toBe(false);
    expect(fallbackAudit.fallbackUsed).toBe(true);
    expect(fallbackAudit.flags).toContain("FALLBACK_POLICY_MATCH");
  });
});