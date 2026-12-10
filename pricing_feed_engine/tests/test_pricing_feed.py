import unittest
from src.pricing_engine import calculate_order_pricing
from src.feed_processor import BulkFeedProcessor
from src.knowledge_pipeline import KnowledgeIndexingPipeline


class TestAssessment05PricingAndFeedEngine(unittest.TestCase):
    def test_1_main_success_path_pricing_feed_and_incremental_rag_sync(self):
        breakdown = calculate_order_pricing(
            unit_price=150.00,
            quantity=2,
            category="Electronics",
            promo_code="WELCOME10",
        )
        # Subtotal 300.00, 10% capped at 30.00 -> Customer pays 270.00; 8% commission = 21.60; Seller gets 248.40
        self.assertEqual(breakdown.subtotal, 300.00)
        self.assertEqual(breakdown.discount_amount, 30.00)
        self.assertEqual(breakdown.final_customer_total, 270.00)
        self.assertEqual(breakdown.marketplace_commission, 21.60)
        self.assertEqual(breakdown.seller_net_payout, 248.40)

        csv_data = (
            "seller_id,sku,name,category,price,stock,description\n"
            "SEL-01,TECH-ANC-01,AeroPulse Wireless Headphones,Electronics,149.99,20,ANC wireless audio with 40h battery\n"
        )
        processor = BulkFeedProcessor()
        report1 = processor.ingest_csv("SEL-01", csv_data)
        self.assertEqual(report1.processed_count, 1)
        self.assertEqual(len(report1.quarantined_rows), 0)

        # Idempotent re-run skips unchanged row
        report2 = processor.ingest_csv("SEL-01", csv_data)
        self.assertEqual(report2.processed_count, 0)
        self.assertEqual(report2.skipped_unchanged, 1)

        # Knowledge pipeline indexes chunks and skips unchanged on second sync
        pipeline = KnowledgeIndexingPipeline(chunk_size=80)
        sync1 = pipeline.sync_catalog_documents(list(processor.catalog.values()))
        self.assertGreaterEqual(sync1.indexed_chunks, 1)

        sync2 = pipeline.sync_catalog_documents(list(processor.catalog.values()))
        self.assertEqual(sync2.indexed_chunks, 0)
        self.assertEqual(sync2.skipped_unchanged_docs, 1)

    def test_2_invalid_input_handling_rejects_bad_promos_and_quarantines_malformed_csv_rows(self):
        with self.assertRaises(ValueError):
            calculate_order_pricing(unit_price=-10, quantity=1, category="Electronics")

        with self.assertRaises(ValueError):
            calculate_order_pricing(unit_price=50.00, quantity=1, category="Electronics", promo_code="FLAT15")

        csv_data = (
            "seller_id,sku,name,category,price,stock,description\n"
            "SEL-01,BAD-01,X,Electronics,-25,5,Invalid negative price and short name\n"
            "SEL-01,GOOD-01,ErgoLift Desk Mat,Home & Office,59.00,12,Ergonomic standing desk mat\n"
        )
        processor = BulkFeedProcessor()
        report = processor.ingest_csv("SEL-01", csv_data)
        self.assertEqual(report.processed_count, 1)
        self.assertEqual(len(report.quarantined_rows), 1)
        self.assertEqual(report.quarantined_rows[0]["sku"], "BAD-01")

    def test_3_authorization_boundary_quarantines_cross_seller_feed_rows(self):
        csv_data = (
            "seller_id,sku,name,category,price,stock,description\n"
            "SEL-02,HIJACK-01,Unauthorized Competitor SKU,Electronics,99.00,10,Injected seller row\n"
        )
        processor = BulkFeedProcessor()
        report = processor.ingest_csv("SEL-01", csv_data)
        self.assertEqual(report.processed_count, 0)
        self.assertEqual(len(report.quarantined_rows), 1)
        self.assertIn("Seller ID mismatch", report.quarantined_rows[0]["reason"])

    def test_4_failure_and_lifecycle_path_retires_stale_documents_when_removed_from_catalog(self):
        pipeline = KnowledgeIndexingPipeline()
        items = [
            {
                "seller_id": "SEL-01",
                "sku": "SKU-OLD",
                "name": "Legacy Wired Headset",
                "category": "Electronics",
                "description": "Discontinued headset",
            }
        ]
        pipeline.sync_catalog_documents(items)
        self.assertIn("SKU-OLD#0", pipeline.vector_index)

        # Sync with empty active catalog retires stale vectors cleanly
        cleanup_stats = pipeline.sync_catalog_documents([])
        self.assertEqual(cleanup_stats.retired_stale_docs, 1)
        self.assertNotIn("SKU-OLD#0", pipeline.vector_index)


if __name__ == "__main__":
    unittest.main()