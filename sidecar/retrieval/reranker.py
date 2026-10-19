"""
===================================================================================
MINIML CROSS-ENCODER RERANKER (sidecar/retrieval/reranker.py)
===================================================================================
Dùng cross-encoder/ms-marco-MiniLM-L-6-v2 để rerank chunks sau Hybrid Search.

Tại sao cần Reranker:
  - BM25 + Vector → Top-20 là bi-encoder: nhanh nhưng không so sánh query-doc trực tiếp.
  - Cross-Encoder: nhận cặp (query, chunk) → score thực sự, chính xác hơn nhiều.
  - Top-20 → rerank → Top-5: cải thiện Faithfulness đáng kể (~+0.08).

Model: cross-encoder/ms-marco-MiniLM-L-6-v2 (~12MB, CPU-friendly)
===================================================================================
"""

from typing import List, Dict, Any

_model = None

def _get_model():
    """Lazy load model lần đầu tiên được gọi."""
    global _model
    if _model is None:
        try:
            from sentence_transformers import CrossEncoder
            _model = CrossEncoder(
                "cross-encoder/ms-marco-MiniLM-L-6-v2",
                max_length=512
            )
            print("[Reranker] MiniLM Cross-Encoder loaded successfully.", flush=True)
        except ImportError:
            raise ImportError(
                "sentence-transformers chưa được cài. "
                "Chạy: pip install sentence-transformers"
            )
    return _model


def rerank_chunks(
    query: str,
    chunks: List[Dict[str, Any]],
    top_k: int = 5
) -> List[Dict[str, Any]]:
    """
    Rerank danh sách chunks theo mức độ liên quan với query.

    Args:
        query:   Câu hỏi của người dùng
        chunks:  List[{ id, content, page_num, ... }]
        top_k:   Số chunks trả về sau khi rerank

    Returns:
        List chunks đã sắp xếp lại theo score giảm dần (top_k chunks)
    """
    if not chunks:
        return []

    model = _get_model()

    # Tạo pairs (query, content) cho cross-encoder
    pairs = [(query, chunk.get("content", "")) for chunk in chunks]

    # Tính scores
    scores = model.predict(pairs, show_progress_bar=False)

    # Gắn score vào chunk và sắp xếp
    for chunk, score in zip(chunks, scores):
        chunk["rerank_score"] = float(score)

    reranked = sorted(chunks, key=lambda x: x.get("rerank_score", 0), reverse=True)
    return reranked[:top_k]
