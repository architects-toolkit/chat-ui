---
"@architects-toolkit/chat-ui": patch
---

Sanitize attachment-preview URLs at the image sink with `safeEmbedUrl` so a host-supplied attachment URL that bypasses creation-time validation can never reach the DOM with an unsafe scheme (CodeQL js/xss-through-dom).
