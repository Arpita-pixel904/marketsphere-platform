"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMarketplace } from "@/lib/store-context";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const { products, addToCart } = useMarketplace();
  const product = products.find((p) => p.id === params.id);
  const [selectedVariant, setSelectedVariant] = useState(product?.variants[0] || "");
  const [addedNotice, setAddedNotice] = useState(false);

  if (!product) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Product not found.</p>
        <Link href="/" className="mt-3 inline-block text-sm font-semibold text-indigo-600">
          ← Back to Storefront
        </Link>
      </div>
    );
  }

  const activeVariant = selectedVariant || product.variants[0];

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <Link href="/" className="text-xs font-semibold text-indigo-600 hover:underline">
        ← Back to Storefront
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {product.category} • SKU: {product.sku}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{product.name}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Vendor: <strong>{product.sellerName}</strong> • Rating: ★ {product.rating}
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-slate-900">${product.price.toFixed(2)}</div>
          <div className="text-xs font-semibold text-emerald-600">
            {product.stock > 0 ? `${product.stock} units available` : "Out of Stock"}
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>

      <div className="mt-6">
        <label className="block text-xs font-semibold text-slate-700">Select Variant</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {product.variants.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setSelectedVariant(v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                activeVariant === v
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 text-slate-700"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          disabled={product.stock <= 0}
          onClick={() => {
            addToCart(product, activeVariant, 1);
            setAddedNotice(true);
            setTimeout(() => setAddedNotice(false), 2000);
          }}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300"
        >
          Add to Cart
        </button>
        {addedNotice && <span className="text-xs font-semibold text-emerald-600">Added to cart!</span>}
      </div>
    </div>
  );
}