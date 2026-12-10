import threading
from starlette.concurrency import run_in_threadpool

_model = None
_model_lock = threading.Lock()

def _get_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer

                _model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
    return _model

def _encode_one(text: str) -> list[float]:
    return _get_model.encode(text, normalize_embeddings=True).tolist()

def _encode_batch(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    return _get_model().encode(
        texts,
        normalize_embeddings=True,
        batch_size=8,
    ).tolist()



async def generate_embeddings(text: str) -> list[float]:
    return await run_in_threadpool(_encode_one, text)

async def generate_embedding_batch(texts: list[str]) -> list[list[float]]:
    return await run_in_threadpool(_encode_batch, texts)