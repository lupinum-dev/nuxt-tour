---
title: Show people around. Keep Nuxt feeling like Nuxt.
description: Accessible, route-aware product tours with typed definitions, semantic targets, and defaults you can trust.
install: pnpm add @lupinum/nuxt-tour
links:
  - label: Read the guide
    href: $docs.getting-started
features:
  - icon: lucide:image
    title: Images and Vue components
    description: Put an image, a video or a live component inside the default card.
    href: $docs.rich-content
  - icon: lucide:route
    title: Routes and dynamic targets
    description: Move between pages and wait for elements that appear later, without timing guesses.
    href: $docs.routes-and-targets
  - icon: lucide:mouse-pointer-click
    title: Interaction and focus
    description: Decide whether people can use the highlighted control, the whole page, or only the tour.
    href: $docs.interaction-and-focus
  - icon: lucide:palette
    title: Themes and custom cards
    description: Change colours and labels, or bring your own card content and keep the accessible host.
    href: $docs.card-and-labels
---

::code-group
```ts [Tour]
export default defineTour({
  id: 'onboarding',
  steps: [{
    id: 'create-project',
    route: '/projects',
    target: 'new-project',
    title: 'Create your first project',
    content: 'Start here, then invite your team.',
  }],
})
```
```vue [Target]
<template>
  <button v-tour-target="'new-project'">
    New project
  </button>
</template>
```
```vue [Start]
<script setup lang="ts">
const onboarding = useNuxtTour('onboarding')
</script>

<template>
  <button @click="onboarding.start()">
    Show me around
  </button>
</template>
```
::
