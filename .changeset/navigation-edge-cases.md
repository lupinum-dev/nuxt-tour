---
'@lupinum/nuxt-tour': patch
---

Fix tours that ended, froze or showed the wrong step after navigation to an unavailable step.

- Plain Vue: a step whose `route` is the open page no longer ends the tour with `ROUTE_FAILED`.
- `previous()` returns to the page of the current step and shows it again when no earlier step is available.
- `goTo()` and `start({ at })` reject with `STEP_UNAVAILABLE` when the target is missing and uses `missing: 'skip'`.
- The `TARGET_NOT_FOUND` message names the target and lists the registered target IDs.
