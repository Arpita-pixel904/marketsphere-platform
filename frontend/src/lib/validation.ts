import { z } from "zod";

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Full name must be at least 2 characters"),
  email: z.string().trim().email("Enter a valid email address"),
  shippingAddress: z.string().trim().min(10, "Enter a complete shipping address"),
  paymentMethod: z.enum(["card", "upi", "cod"], {
    errorMap: () => ({ message: "Select a valid payment method" })
  })
});

export const sellerProductSchema = z.object({
  name: z.string().trim().min(3, "Product name must be at least 3 characters"),
  sku: z.string().trim().min(3, "SKU must be at least 3 characters"),
  description: z.string().trim().min(10, "Description must be at least 10 characters"),
  category: z.enum(["Electronics", "Apparel", "Home & Office", "Accessories"]),
  price: z.coerce.number().positive("Price must be greater than 0"),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative"),
  variants: z.string().trim().min(1, "Provide at least one variant")
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type SellerProductInput = z.infer<typeof sellerProductSchema>;