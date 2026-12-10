from typing import Literal
from pydantic import BaseModel, Field, field_validator


class RecommendationRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=64)
    anchor_product_id: str | None = None
    preferred_categories: list[str] = Field(default_factory=list)
    seller_scope_id: str | None = None
    limit: int = Field(default=3, ge=1, le=10)
    simulate_model_timeout: bool = False

    @field_validator("user_id")
    @classmethod
    def strip_user_id(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("user_id cannot be blank")
        return cleaned


class RecommendedProduct(BaseModel):
    product_id: str
    sku: str
    name: str
    category: str
    seller_id: str
    price: float
    stock: int
    score: float
    reason: str


class RecommendationResponse(BaseModel):
    user_id: str
    strategy: Literal["personalized", "similar_item", "popular_fallback"]
    fallback_used: bool
    latency_ms: float
    items: list[RecommendedProduct]


class RetrievalRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=500)
    category: str | None = None
    seller_scope_id: str | None = None
    top_k: int = Field(default=3, ge=1, le=10)
    simulate_model_timeout: bool = False

    @field_validator("query")
    @classmethod
    def strip_query(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("query must contain at least 2 non-whitespace characters")
        return cleaned


class RetrievalCitation(BaseModel):
    source_id: str
    product_id: str
    seller_id: str
    title: str
    snippet: str
    similarity_score: float


class RetrievalResponse(BaseModel):
    query: str
    fallback_used: bool
    latency_ms: float
    citations: list[RetrievalCitation]