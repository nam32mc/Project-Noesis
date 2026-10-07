# 📐 Noesis — System Design Reference

Tài liệu thiết kế kiến trúc và giao diện hệ thống chi tiết (7 tab & interactive demo) được lưu tại:

- [`noesis_system_design.html`](../noesis_system_design.html)
- [`noesis_build_guide.md`](../noesis_build_guide.md)
- [`GEMINI.md`](../GEMINI.md)

---

## 🏗️ 3-Process Model Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    ELECTRON APP                          │
│                                                          │
│  ┌──────────────┐    IPC (contextBridge)    ┌──────────┐│
│  │   RENDERER   │◄──────────────────────────►│   MAIN   ││
│  │  React 18    │                            │  Node.js ││
│  │  (UI Layer)  │                            │(Backend) ││
│  └──────────────┘                            └────┬─────┘│
│                                                    │      │
│                                              stdin/stdout │
│                                                    │      │
│                                              ┌─────▼─────┐│
│                                              │  PYTHON    ││
│                                              │  SIDECAR   ││
│                                              │ (Reranker) ││
│                                              └───────────┘│
└─────────────────────────────────────────────────────────┘
```
