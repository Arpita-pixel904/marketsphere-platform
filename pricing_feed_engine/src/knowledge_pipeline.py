import hashlib
import math
from dataclasses import dataclass
from typing import Any

KEYWORDS = [
    "wireless", "headphones", "battery", "anc",
    "desk", "mat", "ergonomic", "keyboard",
    "jacket", "waterproof", "usb", "hub",
]


def embed_chunk(text: str) -> list[float]:
    lower = text.lower()
    raw = [1.0 if kw in lower else 0.0 for kw in KEYWORDS]
    norm = math.sqrt(sum(x * x for x in raw))
    if norm == 0:
        return raw
    return [round(x / norm, 6) for x in raw]


@dataclass
class IndexSyncStats:
    indexed_chunks: int
    skipped_unchanged_docs: int
    retired_stale_docs: int


class KnowledgeIndexingPipeline:
    def __init__(self, chunk_size: int = 120) -> None:
        self.chunk_size = chunk_size
        self.doc_hashes: dict[str, str] = {}
        self.vector_index: dict[str, dict[str, Any]] = {}

    def _chunk_text(self, text: str) -> list[str]:
        cleaned = " ".join(text.split())
        if not cleaned:
            return []
        return [
            cleaned[i : i + self.chunk_size]
            for i in range(0, len(cleaned), self.chunk_size)
        ]

    def sync_catalog_documents(self, active_items: list[dict[str, Any]]) -> IndexSyncStats:
        stats = IndexSyncStats(indexed_chunks=0, skipped_unchanged_docs=0, retired_stale_docs=0)
        active_skus = set()

        for item in active_items:
            sku = item["sku"]
            active_skus.add(sku)
            full_text = f"{item['name']} ({item['category']}): {item.get('description', '')}".strip()
            content_hash = hashlib.sha256(full_text.encode("utf-8")).hexdigest()

            if self.doc_hashes.get(sku) == content_hash:
                stats.skipped_unchanged_docs += 1
                continue

            # Remove old chunks for updated document before re-indexing
            old_keys = [k for k in self.vector_index if k.startswith(f"{sku}#")]
            for k in old_keys:
                del self.vector_index[k]

            chunks = self._chunk_text(full_text)
            for idx, chunk in enumerate(chunks):
                chunk_id = f"{sku}#{idx}"
                self.vector_index[chunk_id] = {
                    "chunk_id": chunk_id,
                    "sku": sku,
                    "seller_id": item["seller_id"],
                    "category": item["category"],
                    "text": chunk,
                    "embedding": embed_chunk(chunk),
                }
                stats.indexed_chunks += 1

            self.doc_hashes[sku] = content_hash

        # Retire stale documents that are no longer present in the active catalog
        stale_skus = [sku for sku in list(self.doc_hashes.keys()) if sku not in active_skus]
        for stale_sku in stale_skus:
            del self.doc_hashes[stale_sku]
            for k in [k for k in self.vector_index if k.startswith(f"{stale_sku}#")]:
                del self.vector_index[k]
            stats.retired_stale_docs += 1

        return stats