// The Nuxt Tour docs: Markdown in content/ (home.md and docs/), the frame from @lupinum/ginko-docs.
// The site reads only files; it needs no Ginko platform.
import { defineComponents, defineSite } from '@lupinum/ginko'
import { components, docsCollection, docsHome } from '@lupinum/ginko-docs/config'
import site from './site.json' with { type: 'json' }

// The live demos: app/components/global/TourDemo.vue and TourRecipeGallery.vue.
const demos = defineComponents({
  'tour-demo': { kind: 'block', label: 'Tour demo', describe: 'The live tour through a sample project workspace.', props: {} },
  'tour-recipe-gallery': { kind: 'block', label: 'Recipe lab', describe: 'The live recipes with their code.', props: {} },
})

export default defineSite({
  name: site.name,
  url: site.url,
  timeZone: 'Europe/Vienna',
  week: { firstDay: 'mo', workdays: ['mo', 'tu', 'we', 'th', 'fr'] },
  locales: ['en'],
  currency: 'EUR',
  seo: { description: site.description, color: '#00dc82' },
  agents: { description: 'Use these docs when building accessible, route-aware product tours for Nuxt or Vue applications.' },
  linkCheck: { anchors: 'error', redirected: 'error' },
  pages: { home: '/' },
  entries: { docs: '/docs/[slug]' },
  // `/docs`, and addresses from before Ginko 0.19 that are not a page. A page names its own in `$redirectFrom`.
  redirects: [
    { from: '/docs', to: '/docs/getting-started' },
    { from: '/raw/docs/implementation.md', to: '/docs/release-evidence.md' },
    { from: '/raw/docs/recipes/customization.md', to: '/docs/card-and-labels.md' },
    { from: '/raw/docs/:section/:page', to: '/docs/:page' },
    { from: '/raw/docs/:page', to: '/docs/:page' },
    { from: '/sitemap_index.xml', to: '/sitemap.xml' },
  ],
  components: { ...components, ...demos },
  studio: { id: 'nuxt-tour-docs', bricks: [] },
  bricks: { home: docsHome(), docs: docsCollection() },
})
