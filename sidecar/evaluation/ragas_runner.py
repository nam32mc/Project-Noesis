"""
===================================================================================
RAGAS EVALUATION RUNNER (sidecar/evaluation/ragas_runner.py)
===================================================================================
Chạy RAGAS framework để đánh giá chất lượng RAG pipeline trên golden set.

Metrics được đo:
  - Faithfulness:     Câu trả lời có trung thực với context không? (không hallucinate)
  - Answer Relevance: Câu trả lời có trả lời đúng câu hỏi không?
  - Context Precision: Context retrieved có chứa thông tin cần thiết không?
  - Context Recall:   Context retrieved có đủ thông tin để trả lời không?

Input format (samples):
  [
    {
      "question": "...",
      "answer": "...",           # câu trả lời của RAG
      "contexts": ["...", "..."], # chunks được retrieved
      "ground_truth": "..."      # câu trả lời chuẩn từ golden set
    }
  ]
===================================================================================
"""

from typing import List, Dict, Any


def run_ragas_evaluation(samples: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Chạy RAGAS evaluation trên danh sách samples.

    Returns:
        {
          "scores": { "faithfulness": 0.94, "answer_relevancy": 0.87, ... },
          "per_sample": [...],
          "error": null
        }
    """
    if not samples:
        return {"error": "No samples provided", "scores": {}}

    try:
        from datasets import Dataset
        from ragas import evaluate
        from ragas.metrics import (
            faithfulness,
            answer_relevancy,
            context_precision,
            context_recall,
        )

        # Chuẩn bị dataset
        data = {
            "question": [s["question"] for s in samples],
            "answer": [s["answer"] for s in samples],
            "contexts": [s.get("contexts", []) for s in samples],
            "ground_truth": [s.get("ground_truth", "") for s in samples],
        }
        dataset = Dataset.from_dict(data)

        # Chạy evaluation
        result = evaluate(
            dataset,
            metrics=[faithfulness, answer_relevancy, context_precision, context_recall],
        )

        scores = {
            "faithfulness": round(float(result["faithfulness"]), 4),
            "answer_relevancy": round(float(result["answer_relevancy"]), 4),
            "context_precision": round(float(result["context_precision"]), 4),
            "context_recall": round(float(result["context_recall"]), 4),
        }

        return {
            "scores": scores,
            "sample_count": len(samples),
            "error": None,
        }

    except ImportError as e:
        return {
            "error": f"RAGAS dependencies not installed: {e}. Run: pip install ragas datasets",
            "scores": {},
        }
    except Exception as e:
        return {
            "error": str(e),
            "scores": {},
        }
