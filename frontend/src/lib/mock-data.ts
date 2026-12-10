import { Order, Product } from "./types";

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: "MS-101",
    sku: "TECH-ANC-01",
    name: "AeroPulse ANC Wireless Headphones",
    description: "Active noise-canceling over-ear headphones with 40-hour battery life and multipoint Bluetooth.",
    category: "Electronics",
    price: 149.99,
    stock: 24,
    sellerId: "SEL-01",
    sellerName: "VoltEdge Audio",
    rating: 4.8,
    variants: ["Matte Black", "Silver Mist"]
  },
  {
    id: "MS-102",
    sku: "HOME-DSK-02",
    name: "ErgoLift Standing Desk Mat",
    description: "High-density anti-fatigue ergonomic mat designed for standing workstations.",
    category: "Home & Office",
    price: 59.0,
    stock: 15,
    sellerId: "SEL-02",
    sellerName: "NordicWork Studio",
    rating: 4.6,
    variants: ["Charcoal", "Slate Gray"]
  },
  {
    id: "MS-103",
    sku: "APP-JKT-03",
    name: "Stratos All-Weather Commuter Jacket",
    description: "Water-resistant breathable shell jacket with sealed seams and hidden utility pockets.",
    category: "Apparel",
    price: 118.5,
    stock: 4,
    sellerId: "SEL-03",
    sellerName: "UrbanTrail Outfitters",
    rating: 4.7,
    variants: ["S", "M", "L", "XL"]
  },
  {
    id: "MS-104",
    sku: "ACC-HUB-04",
    name: "ThunderDock 8-in-1 USB-C Hub",
    description: "Aluminum USB-C hub with 4K HDMI, 100W PD pass-through, SD card reader, and Gigabit Ethernet.",
    category: "Accessories",
    price: 69.99,
    stock: 38,
    sellerId: "SEL-01",
    sellerName: "VoltEdge Audio",
    rating: 4.9,
    variants: ["Space Gray"]
  },
  {
    id: "MS-105",
    sku: "TECH-KBD-05",
    name: "KeyCraft 75% Mechanical Keyboard",
    description: "Hot-swappable wireless mechanical keyboard with tactile switches and PBT keycaps.",
    category: "Electronics",
    price: 129.0,
    stock: 0,
    sellerId: "SEL-01",
    sellerName: "VoltEdge Audio",
    rating: 4.8,
    variants: ["Tactile Brown", "Linear Red"]
  }
];

export const INITIAL_ORDERS: Order[] = [
  {
    id: "ORD-9001",
    customerName: "Aarav Mehta",
    shippingAddress: "402 Residency Road, Pune, MH 411001",
    items: [
      {
        product: INITIAL_PRODUCTS[0],
        variant: "Matte Black",
        quantity: 1
      }
    ],
    totalAmount: 149.99,
    status: "Shipped",
    createdAt: "2026-12-09T10:15:00Z"
  }
];