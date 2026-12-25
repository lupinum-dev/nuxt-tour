---
"@lupinum/nuxt-tour": patch
---

Fix `ROUTE_FAILED` when the user or the application opens another page while the tour changes the page. The tour now ends as `cancelled` with the reason `route-changed`.
