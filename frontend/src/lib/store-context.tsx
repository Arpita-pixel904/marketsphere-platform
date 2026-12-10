"use client";

import React, { createContext, useContext, useState } from "react";
import { INITIAL_ORDERS, INITIAL_PRODUCTS } from "./mock-data";
import { CartItem, Order, Product, UserRole } from "./types";

interface MarketplaceContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  products: Product[];
  cart: CartItem[];
  orders: Order[];
  addToCart: (product: Product, variant?: string, quantity?: number) => void;
  updateCartQuantity: (productId: string, variant: string, quantity: number) => void;
  removeFromCart: (productId: string, variant: string) => void;
  placeOrder: (details: { customerName: string; shippingAddress: string }) => Order;
  addSellerProduct: (newProduct: Omit<Product, "id" | "sellerId" | "sellerName" | "rating">) => {
    ok: boolean;
    error?: string;
  };
  updateProductStock: (productId: string, stock: number) => { ok: boolean; error?: string };
}

const MarketplaceContext = createContext<MarketplaceContextType | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<UserRole>("customer");
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);

  const addToCart = (product: Product, variant?: string, quantity = 1) => {
    if (product.stock <= 0) return;
    const chosenVariant = variant || product.variants[0] || "Standard";
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id && item.variant === chosenVariant
      );
      if (existingIndex > -1) {
        const updated = [...prev];
        const nextQty = Math.min(product.stock, updated[existingIndex].quantity + quantity);
        updated[existingIndex] = { ...updated[existingIndex], quantity: nextQty };
        return updated;
      }
      return [...prev, { product, variant: chosenVariant, quantity: Math.min(product.stock, quantity) }];
    });
  };

  const updateCartQuantity = (productId: string, variant: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, variant);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && item.variant === variant
          ? { ...item, quantity: Math.min(item.product.stock, quantity) }
          : item
      )
    );
  };

  const removeFromCart = (productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.variant === variant))
    );
  };

  const placeOrder = (details: { customerName: string; shippingAddress: string }): Order => {
    const totalAmount = Number(
      cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)
    );
    const newOrder: Order = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: details.customerName,
      shippingAddress: details.shippingAddress,
      items: [...cart],
      totalAmount,
      status: "Confirmed",
      createdAt: new Date().toISOString()
    };

    // Deduct stock on order confirmation
    setProducts((prev) =>
      prev.map((prod) => {
        const orderedQty = cart
          .filter((c) => c.product.id === prod.id)
          .reduce((sum, c) => sum + c.quantity, 0);
        return orderedQty > 0 ? { ...prod, stock: Math.max(0, prod.stock - orderedQty) } : prod;
      })
    );

    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    return newOrder;
  };

  const addSellerProduct = (
    newProduct: Omit<Product, "id" | "sellerId" | "sellerName" | "rating">
  ) => {
    if (role !== "seller" && role !== "admin") {
      return { ok: false, error: "Unauthorized: Seller or Admin role required to add catalog items." };
    }
    const created: Product = {
      ...newProduct,
      id: `MS-${Math.floor(200 + Math.random() * 799)}`,
      sellerId: "SEL-01",
      sellerName: "VoltEdge Audio",
      rating: 5.0
    };
    setProducts((prev) => [created, ...prev]);
    return { ok: true };
  };

  const updateProductStock = (productId: string, stock: number) => {
    if (role !== "seller" && role !== "admin") {
      return { ok: false, error: "Unauthorized: Seller or Admin role required to modify inventory." };
    }
    if (stock < 0 || Number.isNaN(stock)) {
      return { ok: false, error: "Stock count must be zero or a positive integer." };
    }
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, stock } : p)));
    return { ok: true };
  };

  return (
    <MarketplaceContext.Provider
      value={{
        role,
        setRole,
        products,
        cart,
        orders,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        placeOrder,
        addSellerProduct,
        updateProductStock
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error("useMarketplace must be used within MarketplaceProvider");
  return ctx;
}