from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from .schemas import (
    RecommendationRequest,
    RecommendationResponse,
    RetrievalRequest,
    RetrievalResponse,
)
from .engine import generate_recommendations, search_catalog_retrieval

app = FastAPI(
    title="MarketSphere FastAPI Recommendation & Retrieval Service",
    version="1.0.0",
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": "Validation error",
            "details": [
                {"field": ".".join(str(p) for p in err["loc"]), "message": err["msg"]}
                for err in exc.errors()
            ],
        },
    )


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "marketsphere-recommendation-service"}


@app.post("/api/recommendations", response_model=RecommendationResponse)
def recommend_products(payload: RecommendationRequest):
    return generate_recommendations(payload)


@app.post("/api/retrieval/search", response_model=RetrievalResponse)
def retrieve_documents(payload: RetrievalRequest):
    return search_catalog_retrieval(payload)