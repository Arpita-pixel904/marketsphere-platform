import csv
import hashlib
import io
from dataclasses import dataclass, field
from typing import Any

VALID_CATEGORIES = {"Electronics", "Apparel", "Home & Office", "Accessories"}


@dataclass
class FeedIngestionReport:
    seller_id: str
    processed_count: int = 0
    skipped_unchanged: int = 0
    quarantined_rows: list[dict[str, Any]] = field(default_factory=list)


class BulkFeedProcessor:
    def __init__(self) -> None:
        self.catalog: dict[str, dict[str, Any]] = {}
        self._row_hashes: dict[str, str] = {}

    @staticmethod
    def _compute_hash(row: dict[str, Any]) -> str:
        canonical = f"{row['seller_id']}|{row['sku']}|{row['name']}|{row['category']}|{row['price']}|{row['stock']}"
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()

    def ingest_csv(self, seller_id: str, csv_content: str) -> FeedIngestionReport:
        if not seller_id or not seller_id.strip():
            raise ValueError("Seller ID is required for feed ingestion")

        report = FeedIngestionReport(seller_id=seller_id)
        reader = csv.DictReader(io.StringIO(csv_content.strip()))

        for line_num, raw_row in enumerate(reader, start=2):
            row_seller = (raw_row.get("seller_id") or "").strip()
            sku = (raw_row.get("sku") or "").strip()
            name = (raw_row.get("name") or "").strip()
            category = (raw_row.get("category") or "").strip()

            # Enforce seller ownership isolation on bulk feeds
            if row_seller != seller_id:
                report.quarantined_rows.append(
                    {"line": line_num, "sku": sku, "reason": "Seller ID mismatch / unauthorized feed row"}
                )
                continue

            try:
                price = float(raw_row.get("price", ""))
                stock = int(raw_row.get("stock", ""))
                if not sku or len(name) < 3 or category not in VALID_CATEGORIES or price <= 0 or stock < 0:
                    raise ValueError("Failed schema or domain constraints")
            except (ValueError, TypeError):
                report.quarantined_rows.append(
                    {"line": line_num, "sku": sku, "reason": "Malformed numeric or schema fields"}
                )
                continue

            normalized = {
                "seller_id": seller_id,
                "sku": sku,
                "name": name,
                "category": category,
                "price": round(price, 2),
                "stock": stock,
                "description": (raw_row.get("description") or "").strip(),
            }

            row_hash = self._compute_hash(normalized)
            if self._row_hashes.get(sku) == row_hash:
                report.skipped_unchanged += 1
                continue

            self.catalog[sku] = normalized
            self._row_hashes[sku] = row_hash
            report.processed_count += 1

        return report