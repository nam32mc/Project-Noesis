#!/usr/bin/env python3
"""
===================================================================================
NOESIS PYTHON SIDECAR — stdin/stdout JSON-RPC Dispatcher
===================================================================================
Giao thức: JSON-RPC đơn giản qua stdin/stdout (mỗi request = 1 dòng JSON).

Electron Main Process spawn process này qua child_process.spawn() và giao tiếp
bằng cách ghi/đọc từng dòng JSON.

Request format:  { "id": "uuid", "action": "rerank|ragas_eval", "params": {...} }
Response format: { "id": "uuid", "result": {...} }  |  { "id": "uuid", "error": "msg" }

Actions được hỗ trợ:
  - "rerank"    : MiniLM Cross-Encoder reranking
  - "ragas_eval": RAGAS evaluation trên golden set
  - "ping"      : Health check
===================================================================================
"""

import sys
import json
import traceback

def handle_request(request: dict) -> dict:
    action = request.get("action", "")
    params = request.get("params", {})
    req_id = request.get("id", "unknown")

    if action == "ping":
        return {"id": req_id, "result": {"status": "ok", "version": "1.0.0"}}

    elif action == "rerank":
        from retrieval.reranker import rerank_chunks
        query = params.get("query", "")
        chunks = params.get("chunks", [])
        top_k = params.get("top_k", 5)
        reranked = rerank_chunks(query, chunks, top_k)
        return {"id": req_id, "result": {"chunks": reranked}}

    elif action == "ragas_eval":
        from evaluation.ragas_runner import run_ragas_evaluation
        samples = params.get("samples", [])
        results = run_ragas_evaluation(samples)
        return {"id": req_id, "result": results}

    else:
        return {"id": req_id, "error": f"Unknown action: {action}"}


def main():
    """Main loop: đọc từng dòng JSON từ stdin, xử lý, ghi kết quả ra stdout."""
    print(json.dumps({"status": "sidecar_ready"}), flush=True)

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        try:
            request = json.loads(line)
            response = handle_request(request)
        except json.JSONDecodeError as e:
            response = {"id": "unknown", "error": f"JSON parse error: {e}"}
        except Exception as e:
            req_id = request.get("id", "unknown") if "request" in dir() else "unknown"
            response = {"id": req_id, "error": str(e), "traceback": traceback.format_exc()}

        print(json.dumps(response), flush=True)


if __name__ == "__main__":
    main()
