---
"@architects-toolkit/chat-ui": minor
---

Add opt-in sent-message editing. Eligible user messages can render an inline editor that emits `transport.editMessage`; hosts own transcript rewriting, downstream-turn removal, and regeneration. Reserve `meta.editableText` for host-supplied raw prompt text and `meta.editedAt` for the rendered edited marker.
