import { z } from "zod";

export const sellerOnboardingSchema = z.object({
  businessName: z.string().trim().min(2, "Business name must be at least 2 characters"),
  contactEmail: z.string().trim().email("Valid contact email is required"),
  gstin: z.string().trim().min(6, "Valid tax/registration ID is required")
});

export const createProductSchema = z.object({
  sellerId: z.string().trim().min(1, "Seller ID is required"),
  name: z.string().trim().min(3, "Product name must be at least 3 characters"),
  category: z.enum(["Electronics", "Apparel", "Home & Office", "Accessories"]),
  basePrice: z.number().positive("Base price must be greater than 0"),
  variants: z
    .array(
      z.object({
        sku: z.string().trim().min(3),
        label: z.string().trim().min(1),
        price: z.number().positive(),
        stock: z.number().int().min(0)
      })
    )
    .min(1, "At least one SKU variant is required")
});

export const cartItemSchema = z.object({
  userId: z.string().trim().min(1),
  productId: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20)
});

export const checkoutSchema = z.object({
  userId: z.string().trim().min(1),
  customerName: z.string().trim().min(2),
  shippingAddress: z.string().trim().min(10)
});

export const returnRequestSchema = z.object({
  orderId: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  reason: z.string().trim().min(5, "Return reason must be at least 5 characters")
});

export const aiOrchestrateSchema = z.object({
  task: z.enum(["catalog_enrich", "buyer_assist", "return_triage"]),
  prompt: z.string().trim().min(2).max(1000),
  context: z.record(z.any()).optional(),
  simulateProviderError: z.boolean().optional()
});

export const aiStructuredOutputSchema = z.object({
  task: z.string(),
  summary: z.string(),
  highlights: z.array(z.string()),
  confidence: z.number().min(0).max(1),
  fallbackUsed: z.boolean()
});