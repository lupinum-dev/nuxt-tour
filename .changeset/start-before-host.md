---
"@lupinum/nuxt-tour": patch
---

Fix `HOST_NOT_FOUND` when a component starts a tour in `onMounted()` and `<TourHost />` comes after it in the template.
