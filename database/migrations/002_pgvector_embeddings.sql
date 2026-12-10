-- Assessment 03: pgvector Semantic Search & RAG Document Store

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS commerce_knowledge_chunks (
    id VARCHAR(48) PRIMARY KEY,
    source_type VARCHAR(32) NOT NULL CHECK (source_type IN ('product_spec', 'seller_policy', 'return_policy')),
    seller_id VARCHAR(32) REFERENCES sellers(id) ON DELETE CASCADE,
    product_id VARCHAR(32) REFERENCES products(id) ON DELETE CASCADE,
    category VARCHAR(64),
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    embedding vector(16) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW cosine similarity index + metadata filter indexes
CREATE INDEX IF NOT EXISTS idx_knowledge_embedding_hnsw
    ON commerce_knowledge_chunks USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_knowledge_filters
    ON commerce_knowledge_chunks(source_type, seller_id, category);