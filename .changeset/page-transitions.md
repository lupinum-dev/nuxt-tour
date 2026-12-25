---
"@lupinum/nuxt-tour": patch
---

Fix steps on another page with a layout transition or the `transition` prop of `<NuxtPage>`. The tour did not wait for them, and Nuxt scrolled its target out of view.
