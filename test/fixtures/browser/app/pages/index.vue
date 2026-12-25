<script setup lang="ts">
defineOptions({ name: 'BrowserFixtureHome' })

const route = useRoute()
const belowFold = useNuxtTour('below-fold')
const pageTransition = useState<{ name: string } | undefined>('page-transition')
const targetVisible = ref(true)
const replacements = ref(0)

function replaceTarget(): void {
  targetVisible.value = false
  replacements.value += 1
  setTimeout(() => {
    targetVisible.value = true
  }, 100)
}
</script>

<template>
  <main>
    <h1>Browser fixture</h1>
    <button
      v-if="route.query.panel === 'open' && targetVisible"
      v-tour-target="'query-target'"
      data-testid="query-target"
      type="button"
      @click="replaceTarget"
    >
      Query target
    </button>
    <button
      data-testid="start-below-fold"
      type="button"
      @click="belowFold.start()"
    >
      Start tour on another page
    </button>
    <button
      data-testid="set-page-transition"
      type="button"
      @click="pageTransition = { name: 'page' }"
    >
      Set page transition
    </button>
    <p data-testid="target-replacements">
      {{ replacements }}
    </p>
  </main>
</template>
