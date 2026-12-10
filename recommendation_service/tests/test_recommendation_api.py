import unittest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


class TestAssessment06FastApiRecommendationService(unittest.TestCase):
    def test_1_main_success_path_recommendations_and_semantic_retrieval(self):
        health = client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

        rec_res = client.post(
            "/api/recommendations",
            json={
                "user_id": "USR-101",
                "preferred_categories": ["Electronics", "Accessories"],
                "limit": 3,
            },
        )
        self.assertEqual(rec_res.status_code, 200)
        body = rec_res.json()
        self.assertEqual(body["strategy"], "personalized")
        self.assertFalse(body["fallback_used"])
        # Out-of-stock item MS-105 must never be recommended
        recommended_ids = [item["product_id"] for item in body["items"]]
        self.assertNotIn("MS-105", recommended_ids)

        ret_res = client.post(
            "/api/retrieval/search",
            json={"query": "wireless noise canceling headphones", "category": "Electronics", "top_k": 2},
        )
        self.assertEqual(ret_res.status_code, 200)
        ret_body = ret_res.json()
        self.assertEqual(ret_body["citations"][0]["product_id"], "MS-101")
        self.assertGreater(ret_body["citations"][0]["similarity_score"], 0.4)

    def test_2_invalid_input_handling_rejects_blank_queries_and_invalid_limits(self):
        bad_rec = client.post("/api/recommendations", json={"user_id": "   ", "limit": 50})
        self.assertEqual(bad_rec.status_code, 422)
        self.assertEqual(bad_rec.json()["error"], "Validation error")

        bad_ret = client.post("/api/retrieval/search", json={"query": " "})
        self.assertEqual(bad_ret.status_code, 422)

    def test_3_authorization_and_tenant_scope_isolates_seller_catalog_results(self):
        scoped_rec = client.post(
            "/api/recommendations",
            json={"user_id": "USR-101", "seller_scope_id": "SEL-02", "limit": 5},
        )
        self.assertEqual(scoped_rec.status_code, 200)
        items = scoped_rec.json()["items"]
        self.assertTrue(all(item["seller_id"] == "SEL-02" for item in items))

        scoped_ret = client.post(
            "/api/retrieval/search",
            json={"query": "wireless headphones", "seller_scope_id": "SEL-02"},
        )
        self.assertEqual(scoped_ret.status_code, 200)
        self.assertEqual(len(scoped_ret.json()["citations"]), 0)

    def test_4_failure_path_falls_back_gracefully_on_model_timeout(self):
        fallback_rec = client.post(
            "/api/recommendations",
            json={"user_id": "USR-101", "simulate_model_timeout": True, "limit": 2},
        )
        self.assertEqual(fallback_rec.status_code, 200)
        data = fallback_rec.json()
        self.assertEqual(data["strategy"], "popular_fallback")
        self.assertTrue(data["fallback_used"])
        self.assertEqual(len(data["items"]), 2)


if __name__ == "__main__":
    unittest.main()