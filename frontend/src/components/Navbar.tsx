"use client";

import Link from "next/link";
import { ShoppingBag, Store, ShieldCheck, Package, Sparkles } from "lucide-react";
import { useMarketplace } from "@/lib/store-context";
import { UserRole } from "@/lib/types";

interface NavbarProps {
  onOpenAssistant: () => void;
}

export default function Navbar({ onOpenAssistant }: NavbarProps) {
  const { role, setRole, cart } = useMarketplace();
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-xl font-bold tracking-tight text-indigo-600">
            MarketSphere
          </Link>
          <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
            <Link href="/" className="hover:text-indigo-600">
              Storefront
            </Link>
            <Link href="/orders" className="flex items-center gap-1 hover:text-indigo-600">
              <Package className="h-4 w-4" /> Orders
            </Link>
            <Link href="/seller" className="flex items-center gap-1 hover:text-indigo-600">
              <Store className="h-4 w-4" /> Seller Hub
            </Link>
            <Link href="/admin" className="flex items-center gap-1 hover:text-indigo-600">
              <ShieldCheck className="h-4 w-4" /> Admin
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <span>Role:</span>
            <select
              aria-label="Active Role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800"
            >
              <option value="customer">Customer</option>
              <option value="seller">Seller</option>
              <option value="admin">Admin</option>
            </select>
          </label>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Assistant
          </button>

          <Link
            href="/cart"
            className="relative inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Cart</span>
            <span
              data-testid="cart-badge"
              className="rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white"
            >
              {cartCount}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}