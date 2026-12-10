"use client";

import { useMarketplace } from "@/lib/store-context";

export default function AdminDashboardPage() {
  const { role, products, orders } = useMarketplace();
  const totalGmv = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const lowStockItems = products.filter((p) => p.stock <= 5);
  const uniqueSellers = new Set(products.map((p) => p.sellerId)).size;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Marketplace Admin Overview</h1>
        <span className="rounded-md bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
          Viewing as {role.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gross Merchandise Value (GMV)</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">${totalGmv.toFixed(2)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Active Verified Sellers</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{uniqueSellers}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Low / Zero Stock Alerts</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{lowStockItems.length}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Inventory Risk Watchlist</h2>
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {lowStockItems.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-2">
              <span>
                <strong>{item.name}</strong> ({item.sellerName})
              </span>
              <span className="font-semibold text-rose-600">{item.stock} remaining</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}