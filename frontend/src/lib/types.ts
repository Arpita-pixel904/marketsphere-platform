export type UserRole = "customer" | "seller" | "admin";

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: "Electronics" | "Apparel" | "Home & Office" | "Accessories";
  price: number;
  stock: number;
  sellerId: string;
  sellerName: string;
  rating: number;
  variants: string[];
}

export interface CartItem {
  product: Product;
  variant: string;
  quantity: number;
}

export type OrderStatus = "Pending" | "Confirmed" | "Shipped" | "Delivered";

export interface Order {
  id: string;
  customerName: string;
  shippingAddress: string;
  items: CartItem[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
}

export interface Citation {
  sourceId: string;
  title: string;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  feedback?: "up" | "down" | null;
  isFallback?: boolean;
}