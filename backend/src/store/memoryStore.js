export const db = {
  sellers: [
    {
      id: "SEL-01",
      businessName: "VoltEdge Audio",
      contactEmail: "ops@voltedge.example",
      gstin: "27AABCV1234F1Z5",
      status: "approved",
      createdAt: "2026-12-01T09:00:00Z"
    }
  ],
  products: [
    {
      id: "MS-101",
      sellerId: "SEL-01",
      name: "AeroPulse ANC Wireless Headphones",
      category: "Electronics",
      basePrice: 149.99,
      variants: [
        { sku: "TECH-ANC-BLK", label: "Matte Black", price: 149.99, stock: 24 },
        { sku: "TECH-ANC-SLV", label: "Silver Mist", price: 154.99, stock: 10 }
      ]
    },
    {
      id: "MS-104",
      sellerId: "SEL-01",
      name: "ThunderDock 8-in-1 USB-C Hub",
      category: "Accessories",
      basePrice: 69.99,
      variants: [
        { sku: "ACC-HUB-GRY", label: "Space Gray", price: 69.99, stock: 38 }
      ]
    }
  ],
  carts: new Map(),
  orders: [],
  returns: []
};