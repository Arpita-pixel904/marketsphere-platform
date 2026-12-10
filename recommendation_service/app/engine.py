import math
import time
from typing import Any
from .schemas import (
    RecommendationRequest,
    RecommendationResponse,
    RecommendedProduct,
    RetrievalCitation,
    RetrievalRequest,
    RetrievalResponse,
)

CATALOG_ITEMS: list[dict[str, Any]] = [
    {
        "product_id": "MS-101",
        "sku": "TECH-ANC-BLK",
        "name": "AeroPulse ANC Wireless Headphones",
        "category": "Electronics",
        "seller_id": "SEL-01",
        "price": 149.99,
        "stock": 24,
        "popularity": 0.96,
        "tags": ["wireless", "headphones", "anc", "audio", "bluetooth", "battery"],
        "snippet": "Active noise-canceling over-ear wireless headphones with 40-hour battery life.",
    },
    {
        "product_id": "MS-104",
        "sku": "ACC-HUB-GRY",
        "name": "ThunderDock 8-in-1 USB-C Hub",
        "category": "Accessories",
        "seller_id": "SEL-01",
        "price": 69.99,
        "stock": 38,
        "popularity": 0.91,
        "tags": ["usb", "hub", "hdmi", "dock", "laptop", "adapter"],
        "snippet": "Aluminum 8-in-1 USB-C hub with 4K HDMI, 100W PD charging, and Gigabit Ethernet.",
    },
    {
        "product_id": "MS-102",
        "sku": "HOME-DSK-CHR",
        "name": "ErgoLift Standing Desk Mat",
        "category": "Home & Office",
        "seller_id": "SEL-02",
        "price": 59.00,
        "stock": 15,
        "popularity": 0.88,
        "tags": ["desk", "mat", "ergonomic", "standing", "office", "posture"],
        "snippet": "High-density anti-fatigue ergonomic standing desk mat for home and office.",
    },
    {
        "product_id": "MS-103",
        "sku": "APP-JKT-M",
        "name": "Stratos All-Weather Commuter Jacket",
        "category": "Apparel",
        "seller_id": "SEL-03",
        "price": 118.50,
        "stock": 4,
        "popularity": 0.84,
        "tags": ["jacket", "waterproof", "commuter", "apparel", "weather"],
        "snippet": "Water-resistant breathable shell jacket with sealed seams.",
    },
    {
        "product_id": "MS-105",
        "sku": "TECH-KBD-BRN",
        "name": "KeyCraft 75% Mechanical Keyboard",
        "category": "Electronics",
        "seller_id": "SEL-01",
        "price": 129.00,
        "stock": 0,  # Out of stock — must be filtered out of active recommendations
        "popularity": 0.95,
        "tags": ["keyboard", "mechanical", "wireless", "tactile"],
        "snippet": "Hot-swappable wireless mechanical keyboard with tactile switches.",
    },
]

VOCAB = [
    "wireless", "headphones", "anc", "audio", "battery",
    "usb", "hub", "hdmi", "dock", "desk", "mat",
    "ergonomic", "standing", "jacket", "waterproof", "keyboard",
]


def _embed(text: str) -> list[float]:
    lower = text.lower()
    vec = [1.0 if token in lower else 0.0 for token in VOCAB]
    norm = math.sqrt(sum(v * v for v in vec))
    return vec if norm == 0 else [v / norm for v in vec]


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return 0.0 if na == 0 or nb == 0 else dot / (na * nb)


def generate_recommendations(req: RecommendationRequest) -> RecommendationResponse:
    started = time.perf_counter()

    # Only recommend in-stock items, and enforce seller isolation when seller_scope_id is set
    in_stock = [
        item
        for item in CATALOG_ITEMS
        if item["stock"] > 0
        and (req.seller_scope_id is None or item["seller_id"] == req.seller_scope_id)
    ]

    # Graceful fallback to popular in-stock items if ML scoring times out
    if req.simulate_model_timeout:
        popular = sorted(in_stock, key=lambda x: x["popularity"], reverse=True)[: req.limit]
        items = [
            RecommendedProduct(
                product_id=p["product_id"],
                sku=p["sku"],
                name=p["name"],
                category=p["category"],
                seller_id=p["seller_id"],
                price=p["price"],
                stock=p["stock"],
                score=p["popularity"],
                reason="Popular in-stock fallback recommendation",
            )
            for p in popular
        ]
        latency_ms = round((time.perf_counter() - started) * 1000, 3)
        return RecommendationResponse(
            user_id=req.user_id,
            strategy="popular_fallback",
            fallback_used=True,
            latency_ms=latency_ms,
            items=items,
        )

    anchor = next((i for i in CATALOG_ITEMS if i["product_id"] == req.anchor_product_id), None)
    preferred_lower = {c.lower() for c in req.preferred_categories}

    scored_list: list[tuple[float, str, dict[str, Any]]] = []
    for item in in_stock:
        if anchor and item["product_id"] == anchor["product_id"]:
            continue

        score = item["popularity"] * 0.4
        reason = "Trending verified marketplace listing"

        if anchor:
            overlap = len(set(anchor["tags"]) & set(item["tags"]))
            same_seller_or_cat = 0.25 if item["category"] == anchor["category"] else 0.1
            score += overlap * 0.15 + same_seller_or_cat
            reason = f"Frequently paired with {anchor['name']}"
        elif item["category"].lower() in preferred_lower:
            score += 0.45
            reason = f"Matches preferred category: {item['category']}"

        scored_list.append((round(min(score, 0.99), 4), reason, item))

    scored_list.sort(key=lambda x: x[0], reverse=True)
    top_items = [
        RecommendedProduct(
            product_id=item["product_id"],
            sku=item["sku"],
            name=item["name"],
            category=item["category"],
            seller_id=item["seller_id"],
            price=item["price"],
            stock=item["stock"],
            score=score,
            reason=reason,
        )
        for score, reason, item in scored_list[: req.limit]
    ]

    strategy = "similar_item" if anchor else ("personalized" if preferred_lower else "popular_fallback")
    latency_ms = round((time.perf_counter() - started) * 1000, 3)

    return RecommendationResponse(
        user_id=req.user_id,
        strategy=strategy,
        fallback_used=(strategy == "popular_fallback"),
        latency_ms=latency_ms,
        items=top_items,
    )


def search_catalog_retrieval(req: RetrievalRequest) -> RetrievalResponse:
    started = time.perf_counter()

    if req.simulate_model_timeout:
        latency_ms = round((time.perf_counter() - started) * 1000, 3)
        return RetrievalResponse(
            query=req.query,
            fallback_used=True,
            latency_ms=latency_ms,
            citations=[],
        )

    q_vec = _embed(req.query)
    matches: list[RetrievalCitation] = []

    for item in CATALOG_ITEMS:
        if req.category and item["category"].lower() != req.category.lower():
            continue
        if req.seller_scope_id and item["seller_id"] != req.seller_scope_id:
            continue

        doc_text = f"{item['name']} {' '.join(item['tags'])} {item['snippet']}"
        sim = round(_cosine(q_vec, _embed(doc_text)), 4)
        if sim > 0.15:
            matches.append(
                RetrievalCitation(
                    source_id=f"DOC-{item['product_id']}",
                    product_id=item["product_id"],
                    seller_id=item["seller_id"],
                    title=item["name"],
                    snippet=item["snippet"],
                    similarity_score=sim,
                )
            )

    matches.sort(key=lambda c: c.similarity_score, reverse=True)
    latency_ms = round((time.perf_counter() - started) * 1000, 3)

    return RetrievalResponse(
        query=req.query,
        fallback_used=False,
        latency_ms=latency_ms,
        citations=matches[: req.top_k],
    )