INSERT INTO sellers (id, business_name, contact_email, status) VALUES
  ('SEL-01', 'VoltEdge Audio', 'ops@voltedge.example', 'approved'),
  ('SEL-02', 'NordicWork Studio', 'hello@nordicwork.example', 'approved')
ON CONFLICT (id) DO NOTHING;

INSERT INTO warehouses (id, seller_id, name, city) VALUES
  ('WH-PUNE-01', 'SEL-01', 'Pune West Fulfillment', 'Pune'),
  ('WH-BLR-01', 'SEL-02', 'Bengaluru Central Hub', 'Bengaluru')
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, seller_id, name, category, description) VALUES
  ('MS-101', 'SEL-01', 'AeroPulse ANC Wireless Headphones', 'Electronics', 'Active noise-canceling headphones with 40h battery life.'),
  ('MS-102', 'SEL-02', 'ErgoLift Standing Desk Mat', 'Home & Office', 'Anti-fatigue ergonomic standing workstation mat.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO skus (sku, product_id, variant_label, unit_price) VALUES
  ('TECH-ANC-BLK', 'MS-101', 'Matte Black', 149.99),
  ('HOME-DSK-CHR', 'MS-102', 'Charcoal', 59.00)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO stock_ledger (sku, warehouse_id, delta_qty, reason, reference_id) VALUES
  ('TECH-ANC-BLK', 'WH-PUNE-01', 25, 'INITIAL_STOCK', 'INIT-001'),
  ('HOME-DSK-CHR', 'WH-BLR-01', 15, 'INITIAL_STOCK', 'INIT-002');