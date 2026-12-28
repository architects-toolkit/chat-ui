---
"@architects-toolkit/chat-ui": patch
---

Harden `safeEmbedUrl` to an explicit scheme allow-list (`http`, `https`, `blob`, raster `data:` media) instead of a deny-list, so never-needed schemes can no longer reach media/embed sinks even if a future scheme-abuse vector appears.
