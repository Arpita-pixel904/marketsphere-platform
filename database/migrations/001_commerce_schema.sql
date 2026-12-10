-- Assessment 03: Normalized Multi-Vendor Commerce & Inventory Schema

CREATE TABLE IF NOT EXISTS sellers (
    id VARCHAR(32) PRIMARY KEY,
    business_name VARCHAR(150) NOT NULL,
    contact_email VARCHAR(180) UNIQUE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS warehouses (
    id VARCHAR(32) PRIMARY KEY,
    seller_id VARCHAR(32) NOT NULL REFERENCES sellers(id) ON DELETE RESTRICT,
    name VARCHAR(120) NOT NULL,
    city VARCHAR(80) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(32) PRIMARY KEY,
    seller_id VARCHAR(32) NOT NULL REFERENCES sellers(id) ON DELETE RESTRICT,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skus (
    sku VARCHAR(48) PRIMARY KEY,
    product_id VARCHAR(32) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_label VARCHAR(80) NOT NULL,
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only stock ledger: on-hand stock = SUM(delta_qty)
CREATE TABLE IF NOT EXISTS stock_ledger (
    id BIGSERIAL PRIMARY KEY,
    sku VARCHAR(48) NOT NULL REFERENCES skus(sku) ON DELETE RESTRICT,
    warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    delta_qty INTEGER NOT NULL CHECK (delta_qty <> 0),
    reason VARCHAR(40) NOT NULL CHECK (reason IN ('INITIAL_STOCK', 'RESTOCK', 'ORDER_COMMIT', 'RETURN_RESTOCK', 'DAMAGE_ADJUST')),
    reference_id VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock_reservations (
    id VARCHAR(40) PRIMARY KEY,
    sku VARCHAR(48) NOT NULL REFERENCES skus(sku) ON DELETE RESTRICT,
    warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    user_id VARCHAR(40) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMMITTED', 'EXPIRED', 'RELEASED')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(40) PRIMARY KEY,
    user_id VARCHAR(40) NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    status VARCHAR(24) NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id VARCHAR(40) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    sku VARCHAR(48) NOT NULL REFERENCES skus(sku) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0)
);

-- Performance indexes for catalog lookup, seller isolation, and inventory aggregation
CREATE INDEX IF NOT EXISTS idx_products_seller_category ON products(seller_id, category);
CREATE INDEX IF NOT EXISTS idx_skus_product_id ON skus(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_ledger_sku_wh ON stock_ledger(sku, warehouse_id);
CREATE INDEX IF NOT EXISTS idx_reservations_sku_status ON stock_reservations(sku, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC);