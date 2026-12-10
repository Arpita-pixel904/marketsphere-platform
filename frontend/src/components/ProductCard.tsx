"use client";

import Link from "next/link";
import { Product } from "@/lib/types";
import { useMarketplace } from "@/lib/store-context";

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useMarketplace();
  const isOutOfStock = product.stock <= 0;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
            {product.category}
          </span>
          <span
            className={`font-semibold ${
              isOutOfStock
                ? "text-rose-600"
                : product.stock <= 5
                  ? "text-amber-600"
                  : "text-emerald-600"
            }`}
          >
            {isOutOfStock ? "Out of Stock" : `${product.stock} in stock`}
          </span>
        </div>

        <Link href={`/products/${product.id}`} className="group">
          <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-600">
            {product.name}
          </h3>
        </Link>
        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{product.description}</p>

        <div className="mt-3 text-xs text-slate-500">
          Sold by <span className="font-medium text-slate-700">{product.sellerName}</span> • ★{" "}
          {product.rating}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-lg font-bold text-slate-900">${product.price.toFixed(2)}</span>
        <div className="flex items-center gap-2">
          <Link
            href={`/products/${product.id}`}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => addToCart(product)}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isOutOfStock ? "Unavailable" : "Add to Cart"}
          </button>
        </div>
      </div>
    </div>
  );
}