---
"@architects-toolkit/chat-ui": patch
---

Fix npm package export correctness: CommonJS consumers now resolve `.d.cts` declarations, the root and `./element` entrypoints pass package/type validation, bundlers receive `sideEffects: false`, and the browser-only IIFE artifact is no longer advertised as a module subpath.
