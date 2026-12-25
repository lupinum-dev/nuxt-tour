# Changelog

## 0.4.1

### Patch Changes

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix a tour in plain Vue that closed without a message when it started before Vue Router had opened the first page.

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix long words and addresses that made the card scroll sideways on narrow screens.

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix the unclear error for an empty file in `app/tours`. It now names the file and shows the missing export.

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix steps on another page with a layout transition or the `transition` prop of `<NuxtPage>`. The tour did not wait for them, and Nuxt scrolled its target out of view.

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix `ROUTE_FAILED` when the user or the application opens another page while the tour changes the page. The tour now ends as `cancelled` with the reason `route-changed`.

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix steps on another Nuxt page whose target is below the first screen. Nuxt scrolled back to the top after the tour, so the target was not visible.

- [#55](https://github.com/lupinum-dev/nuxt-tour/pull/55) [`9369939`](https://github.com/lupinum-dev/nuxt-tour/commit/936993902d59725a6d57147788c627c2c03beebc) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix `HOST_NOT_FOUND` when a component starts a tour in `onMounted()` and `<TourHost />` comes after it in the template.

## 0.4.0

### Minor Changes

- [#53](https://github.com/lupinum-dev/nuxt-tour/pull/53) [`63530d4`](https://github.com/lupinum-dev/nuxt-tour/commit/63530d4c2a6e482ee9e6785f9d98e40725565854) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Add routes that are known at run time: a step's `route` can be a function that returns the destination.

- [#51](https://github.com/lupinum-dev/nuxt-tour/pull/51) [`5fff026`](https://github.com/lupinum-dev/nuxt-tour/commit/5fff0265da1c7c711b82bdbead771e3861955e38) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Add preview support for Nuxt 5. The package now installs on Nuxt 5 alpha versions and no longer imports `vue-router` itself, which also fixes the build of apps that do not install it. Nuxt 4 stays the supported version until Nuxt 5 is stable.

### Patch Changes

- [#49](https://github.com/lupinum-dev/nuxt-tour/pull/49) [`47eb3e1`](https://github.com/lupinum-dev/nuxt-tour/commit/47eb3e13290fc9a4062e46506c7b3436317cfc51) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix tours that ended, froze or showed the wrong step after navigation to an unavailable step.
  
  - Plain Vue: a step whose `route` is the open page no longer ends the tour with `ROUTE_FAILED`.
  - `previous()` returns to the page of the current step and shows it again when no earlier step is available.
  - `goTo()` and `start({ at })` reject with `STEP_UNAVAILABLE` when the target is missing and uses `missing: 'skip'`.
  - The `TARGET_NOT_FOUND` message names the target and lists the registered target IDs.

- [#53](https://github.com/lupinum-dev/nuxt-tour/pull/53) [`63530d4`](https://github.com/lupinum-dev/nuxt-tour/commit/63530d4c2a6e482ee9e6785f9d98e40725565854) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix a tour that ended silently when its destination redirects, for example to an address with a language prefix. It continues on the page that opens.

## 0.3.0

### Minor Changes

- [#35](https://github.com/lupinum-dev/nuxt-tour/pull/35) [`8e4e363`](https://github.com/lupinum-dev/nuxt-tour/commit/8e4e363a78b556041e2bb36da28d28d891e69634) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Add a fade-out when a tour ends, and remove the Skip button from the final step.
  
  Finish and the close control end the tour from the final step. The close button hover is smoother.

### Patch Changes

- [#34](https://github.com/lupinum-dev/nuxt-tour/pull/34) [`5ff00cd`](https://github.com/lupinum-dev/nuxt-tour/commit/5ff00cd8dff0b503d505df43de5eb8a8651eb9c3) Thanks [@Mat4m0](https://github.com/Mat4m0)! - Fix spotlight and step transitions so they stay stable while the page scrolls or its layout changes.
  
  The spotlight now travels with scroll and layout changes, and an early reveal only starts when the next target is also close horizontally.

## v0.2.1

[compare changes](https://github.com/lupinum-dev/nuxt-tour/compare/v0.2.0...v0.2.1)

### 🩹 Fixes

- **build:** Preserve imports used only by Vue templates so packed tours render their explanatory content.

- **tour:** Release target isolation only after the latest overlay movement finishes, including geometry updates during travel ([9f80ede](https://github.com/lupinum-dev/nuxt-tour/commit/9f80ede)).
- **vue:** Share the app-scoped runtime injection key across Vite's optimized entry and external Vue components; certify cold dev startup and reload ([73cf57a](https://github.com/lupinum-dev/nuxt-tour/commit/73cf57a)).

- **docs:** Include executable tour demos in packaged guidance ([632896f](https://github.com/lupinum-dev/nuxt-tour/commit/632896f))

### ❤️ Contributors

- Mat4m0 <matthias@lupinum.com>

## v0.2.0

[compare changes](https://github.com/lupinum-dev/nuxt-tour/compare/v0.1.3...v0.2.0)

### Features

- Move and resize one spotlight between nearby visible targets, with adaptive timing and continuous redirection.
- Add the application-level `motion: 'auto' | 'none'` option for Nuxt and Vue. Automatic motion respects reduced-motion preferences.
- Add `gap` for clear spacing beyond the spotlight and arrow, plus a themeable arrow size.
- Add typed `actions` and `progress` slots, tour identity in slot context, and reactive translated headings through `labels.step`.
- Add cancellable loading feedback during slow preparation, improve narrow-screen card layout, and update the developer-focused documentation demos.

### Fixes

- Stop native scrolling when a tour is cancelled, including after early card reveal.
- Block modal background input from the first covered frame and restore focus correctly after cancellation.
- Keep the arrow attached during card animation and prevent unrelated paused animations from stalling navigation.
- Accept native `scroll.behavior: 'instant'` and remove button scaling under reduced motion.
- Correct preparation cleanup and custom-card error-handling examples.

### Compatibility

- Existing definitions, controllers, and `offset` values keep their meaning. Use either `gap` or `offset` on a step.
- The default clear gap is 12 CSS pixels. Custom CSS should target `data-tour-part` attributes without assuming the internal parent-child structure.
- No new runtime dependency. The complete default UI remains within the 30 KiB gzip budget, including CSS and dependencies, with Vue external.

### Maintenance

- Add a reproducible bundle budget check and browser regressions for motion, cancellation, and initial interaction isolation.
- Enable documentation analytics and CodeRabbit review ([#28](https://github.com/lupinum-dev/nuxt-tour/pull/28)).

## v0.1.3

[compare changes](https://github.com/lupinum-dev/nuxt-tour/compare/v0.1.2...v0.1.3)

### 🚀 Enhancements

- **maintenance:** Verify real installed tour journeys ([#21](https://github.com/lupinum-dev/nuxt-tour/pull/21))

### 🩹 Fixes

- **deps:** Remove vulnerable qs from the docs lockfile ([#19](https://github.com/lupinum-dev/nuxt-tour/pull/19))
- **vue:** Preserve readonly routes at the router boundary ([#20](https://github.com/lupinum-dev/nuxt-tour/pull/20))
- **release:** Restrict retained publication to safe local files ([#22](https://github.com/lupinum-dev/nuxt-tour/pull/22))

### 💅 Refactors

- **release:** Publish the retained tarball directly ([#25](https://github.com/lupinum-dev/nuxt-tour/pull/25))

### ✅ Tests

- **vue:** Wait for observable tour completion ([#24](https://github.com/lupinum-dev/nuxt-tour/pull/24))

### ❤️ Contributors

- Matthias Amon <matthias@lupinum.com>

## v0.1.2

- Align the default tour card, controls, arrow, and spotlight surfaces with the official Nuxt color system.
- Refine the card-to-target seam while preserving positioning, accessibility, and reduced-motion behavior.
- Update the interactive documentation to the certified Ginko Docs Nuxt theme and current product assets.

## v0.1.1

- Eliminate spotlight flicker by painting the covered transition state before revealing each target.
- Add continuous-frame browser regression tests for initial and relocating tour steps.
- Align the interactive documentation with the shared Lupinum Nuxt library theme and current docs runtime.

## v0.1.0

- Add the accessible, route-aware tour runtime for Nuxt 4 and Vue 3.
- Add typed `app/tours` discovery, semantic targets, controller events, and structured errors.
- Add the default tour host, interaction modes, continuous step transitions, Floating UI positioning, and light/dark themeable CSS.
- Add the Nuxt playground, user documentation, clean packed-consumer gate, and protected release workflow.
