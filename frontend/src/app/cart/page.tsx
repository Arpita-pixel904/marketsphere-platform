"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMarketplace } from "@/lib/store-context";
import { checkoutSchema } from "@/lib/validation";

export default function CartPage() {
  const router = useRouter();
  const { cart, updateCartQuantity, removeFromCart, placeOrder } = useMarketplace();
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi" | "cod">("card");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = checkoutSchema.safeParse({
      customerName,
      email,
      shippingAddress,
      paymentMethod
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0] || "form");
        fieldErrors[key] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    placeOrder({
      customerName: parsed.data.customerName,
      shippingAddress: parsed.data.shippingAddress
    });
    router.push("/orders");
  };

  if (cart.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">Your Cart is Empty</h1>
        <p className="mt-1 text-sm text-slate-500">Add items from the storefront to proceed to checkout.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-3 lg:col-span-2">
        <h1 className="text-xl font-bold text-slate-900">Shopping Cart</h1>
        {cart.map((item) => (
          <div
            key={`${item.product.id}-${item.variant}`}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <h2 className="text-sm font-semibold text-slate-900">{item.product.name}</h2>
              <p className="text-xs text-slate-500">
                Variant: {item.variant} • Vendor: {item.product.sellerName}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                ${(item.product.price * item.quantity).toFixed(2)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                aria-label={`Quantity for ${item.product.name}`}
                min={1}
                max={item.product.stock}
                value={item.quantity}
                onChange={(e) =>
                  updateCartQuantity(item.product.id, item.variant, Number(e.target.value))
                }
                className="w-16 rounded-md border border-slate-300 px-2 py-1 text-sm"
              />
              <button
                type="button"
                onClick={() => removeFromCart(item.product.id, item.variant)}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleCheckout}
        noValidate
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-lg font-bold text-slate-900">Checkout</h2>
        <div className="flex justify-between border-b border-slate-100 pb-2 text-sm">
          <span>Order Total</span>
          <span className="font-bold text-slate-900">${subtotal.toFixed(2)}</span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Full Name</label>
          <input
            type="text"
            aria-label="Full Name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.customerName && <p className="mt-1 text-xs text-rose-600">{errors.customerName}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Email</label>
          <input
            type="email"
            aria-label="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Shipping Address</label>
          <textarea
            aria-label="Shipping Address"
            rows={2}
            value={shippingAddress}
            onChange={(e) => setShippingAddress(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.shippingAddress && (
            <p className="mt-1 text-xs text-rose-600">{errors.shippingAddress}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Payment Method</label>
          <select
            aria-label="Payment Method"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="card">Credit / Debit Card</option>
            <option value="upi">UPI Instant</option>
            <option value="cod">Cash on Delivery</option>
          </select>
        </div>

        <button
          type="submit"
          className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Place Order (${subtotal.toFixed(2)})
        </button>
      </form>
    </div>
  );
}