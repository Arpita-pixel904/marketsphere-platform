"use client";

import { useMarketplace } from "@/lib/store-context";

export default function OrdersPage() {
  const { orders } = useMarketplace();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Order Tracking</h1>
      {orders.map((order) => (
        <div key={order.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="text-sm font-bold text-indigo-600">{order.id}</span>
              <p className="text-xs text-slate-500">
                Recipient: {order.customerName} • {order.shippingAddress}
              </p>
            </div>
            <div className="text-right">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                {order.status}
              </span>
              <p className="mt-1 text-sm font-bold text-slate-900">
                ${order.totalAmount.toFixed(2)}
              </p>
            </div>
          </div>

          <ul className="mt-3 space-y-1 text-xs text-slate-700">
            {order.items.map((item, idx) => (
              <li key={idx}>
                {item.quantity}x <strong>{item.product.name}</strong> ({item.variant}) — $
                {(item.product.price * item.quantity).toFixed(2)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}