<script setup lang="ts">
defineOptions({ name: 'TourLandingPage' })

// The start page with the live tour. The layer's own start page has no place for a demo; the copy still comes from
// content/home.md, whose free text is the code beside the hero.
const home = await useGinko('home')
const data = computed(() => home.value.data)
const { t } = useI18n()
useGinkoSeo(() => ({ title: data.value.title, description: data.value.description }))

const { state, copy } = useDocsCopy()
// A route link (`$docs.<page>`) goes through the docs router; a URL stays as written.
const { href } = await useDocsSite()
const to = (raw: string) => (raw.startsWith('$') ? href(raw) : raw)

const tour = useNuxtTour('docs-demo')
const errorMessage = ref('')

async function startDemo(): Promise<void> {
  if (tour.pending.value) return
  errorMessage.value = ''
  try {
    await tour.start({ replace: true })
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'The demo could not start.'
  }
}
</script>

<template>
  <div class="docs-landing">
    <div class="docs-landing-inner">
      <section class="tour-hero">
        <div>
          <h1>{{ data.title }}</h1>
          <p class="tour-hero-lead">
            {{ data.description }}
          </p>
          <div class="tour-hero-links">
            <button
              type="button"
              class="docs-button is-large tour-hero-start"
              @click="startDemo"
            >
              <Icon
                name="lucide:play"
                class="docs-icon"
              />Try the live tour
            </button>
            <NuxtLink
              v-for="link in data.links"
              :key="link.href"
              :to="to(link.href)"
              class="docs-button is-large is-soft"
            >
              {{ link.label }}
            </NuxtLink>
          </div>
          <p
            v-if="errorMessage"
            class="tour-hero-error"
            role="alert"
          >
            {{ errorMessage }}
          </p>
          <div
            v-if="data.install"
            class="docs-install"
          >
            <code
              tabindex="0"
              role="region"
              :aria-label="t('docs.installCommand')"
            >{{ data.install }}</code>
            <button
              type="button"
              class="docs-icon-button"
              :aria-label="state === 'copied' ? t('docs.copied') : state === 'failed' ? t('docs.copyFailed') : t('docs.copyCommand')"
              @click="copy(data.install ?? '')"
            >
              <Icon
                v-if="state === 'copied'"
                name="lucide:check"
                class="docs-icon"
              />
              <Icon
                v-else
                name="lucide:copy"
                class="docs-icon"
              />
            </button>
          </div>
        </div>
        <GinkoMarkdown
          v-if="data.body"
          :value="data.body"
          class="docs-prose tour-hero-code"
        />
      </section>

      <div class="tour-landing-demo">
        <TourDemo />
      </div>

      <section
        v-tour-target="'demo-recipes'"
        class="tour-recipes"
        aria-labelledby="tour-recipes-title"
      >
        <h2 id="tour-recipes-title">
          From first tour to product-ready patterns.
        </h2>
        <p>
          Run the patterns in the <NuxtLink :to="href('$docs.recipes')">interactive recipe lab</NuxtLink>, or open the guide you need.
        </p>
        <ul class="docs-features">
          <li
            v-for="feature in data.features"
            :key="feature.title"
            class="docs-feature"
          >
            <div
              v-if="feature.icon"
              class="docs-feature-icon"
            >
              <Icon
                :name="feature.icon"
                class="docs-icon"
              />
            </div>
            <h3>
              <NuxtLink
                v-if="feature.href"
                :to="to(feature.href)"
              >{{ feature.title }}</NuxtLink>
              <template v-else>
                {{ feature.title }}
              </template>
            </h3>
            <p>{{ feature.description }}</p>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
