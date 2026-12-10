"use client";

import { useState } from "react";
import { useMarketplace } from "@/lib/store-context";
import { sellerProductSchema } from "@/lib/validation";

export default function SellerDashboardPage() {
  const { role, products, addSellerProduct, updateProductStock } = useMarketplace();
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<"Electronics" | "Apparel" | "Home & Office" | "Accessories">("Electronics");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [variants, setVariants] = useState("Standard");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canManage = role === "seller" || role === "admin";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    const parsed = sellerProductSchema.safeParse({
      name,
      sku,
      description,
      category,
      price,
      stock,
      variants
    });

    if (!parsed.success) {
      setFeedbackError(parsed.error.issues[0]?.message || "Invalid product details");
      return;
    }

    const res = addSellerProduct({
      name: parsed.data.name,
      sku: parsed.data.sku,
      description: parsed.data.description,
      category: parsed.data.category,
      price: parsed.data.price,
      stock: parsed.data.stock,
      variants: parsed.data.variants.split(",").map((v) => v.trim()).filter(Boolean)
    });

    if (!res.ok) {
      setFeedbackError(res.error || "Action denied");
      return;
    }

    setFeedbackError(null);
    setSuccessMsg("Product listed successfully!");
    setName("");
    setSku("");
    setDescription("");
    setPrice("");
    setStock("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Seller Catalog & Inventory</h1>
          <p className="text-xs text-slate-500">Current Role: {role.toUpperCase()}</p>
        </div>
        {!canManage && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
          >
            Read-only mode: Switch role to Seller or Admin in the top bar to mutate listings.
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">Add New Product</h2>
          {feedbackError && (
            <p role="alert" className="rounded bg-rose-50 p-2 text-xs font-medium text-rose-700">
              {feedbackError}
            </p>
          )}
          {successMsg && (
            <p className="rounded bg-emerald-50 p-2 text-xs font-medium text-emerald-700">
              {successMsg}
            </p>
          )}

          <input
            type="text"
            placeholder="Product Name"
            aria-label="Product Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="SKU (e.g. TECH-99)"
            aria-label="SKU"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="Electronics">Electronics</option>
            <option value="Apparel">Apparel</option>
            <option value="Home & Office">Home & Office</option>
            <option value="Accessories">Accessories</option>
          </select>
          <textarea
            placeholder="Product Description"
            aria-label="Product Description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              placeholder="Price ($)"
              aria-label="Price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Stock"
              aria-label="Stock"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Variants (comma separated)"
            aria-label="Variants"
            value={variants}
            onChange={(e) => setVariants(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Publish Listing
          </button>
        </form>

        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">Active Catalog ({products.length})</h2>
          {products.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {p.name} <span className="text-xs text-slate-400">({p.sku})</span>
                </div>
                <div className="text-xs text-slate-500">
                  ${p.price.toFixed(2)} • Seller: {p.sellerName}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600">Stock:</span>
                <input
                  type="number"
                  aria-label={`Stock for ${p.name}`}
                  min={0}
                  value={p.stock}
                  onChange={(e) => {
                    const res = updateProductStock(p.id, Number(e.target.value));
                    if (!res.ok) setFeedbackError(res.error || "Unauthorized");
                  }}
                  className="w-20 rounded-md border border-slate-300 px-2 py-1 text-sm"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}