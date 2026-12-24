import { access, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { pathToFileURL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { chromium, expect } from '@playwright/test'
import { parseDocument } from 'yaml'

// Installs the output of `pnpm build`, packed as npm would ship it, into a fresh Nuxt or Vue
// application and runs a real tour in a browser. Run `pnpm build` first.
const framework = readArgument('--framework') ?? 'nuxt'
if (framework !== 'nuxt' && framework !== 'vue') {
  throw new Error(`Unsupported framework ${JSON.stringify(framework)}. Expected "nuxt" or "vue".`)
}
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const pkg = { name: packageJson.name, version: packageJson.version }
const frameworkVersion = readArgument('--framework-version') ?? packageJson.devDependencies[framework]
if (!frameworkVersion) throw new Error(`No version was provided for ${framework}.`)
// Resolve Windows short temp paths before Vite compares its root with real files.
const consumer = await realpath(await mkdtemp(join(tmpdir(), 'lupinum-packed-consumer-')))

try {
  await mkdir(join(consumer, 'src'), { recursive: true })
  // Pack like the release job, so the tarball holds exactly what `pnpm build` wrote.
  runPnpm(['pack', '--pack-destination', consumer], 'Packing the built package failed.', process.cwd())
  const tarballs = (await readdir(consumer)).filter(name => name.endsWith('.tgz'))
  if (tarballs.length !== 1) throw new Error(`Expected one packed Tour package, found ${tarballs.length}.`)
  const tarball = join(consumer, tarballs[0])
  await writeFile(join(consumer, 'package.json'), `${JSON.stringify({
    private: true,
    type: 'module',
    packageManager: packageJson.packageManager,
    dependencies: {
      [pkg.name]: pathToFileURL(tarball).href,
      [framework]: frameworkVersion,
      // Nuxt 5 no longer brings its server engine and Vue.
      ...(framework === 'nuxt' && /^\D*5\./.test(frameworkVersion) ? { nitro: '3.0.261221-rc', vue: '^3.5.46' } : {}),
    },
    devDependencies: {
      'typescript': packageJson.devDependencies.typescript,
      'vue-tsc': packageJson.devDependencies['vue-tsc'],
      ...(framework === 'vue' ? { 'vite': packageJson.devDependencies.vite, '@vitejs/plugin-vue': packageJson.devDependencies['@vitejs/plugin-vue'] } : {}),
    },
  }, null, 2)}\n`)

  // Keep the quarantine and build permissions in the isolated install.
  // Only the workspace package inventory changes in this disposable installation.
  const workspace = parseDocument(await readFile('pnpm-workspace.yaml', 'utf8'))
  workspace.set('packages', [])
  await writeFile(join(consumer, 'pnpm-workspace.yaml'), workspace.toString())

  if (framework === 'nuxt') await writeNuxtConsumer()
  else await writeVueConsumer()

  runPnpm(['install', '--ignore-scripts'], 'Packed consumer installation failed.')
  const installed = JSON.parse(await readFile(join(consumer, 'node_modules', framework, 'package.json'), 'utf8'))
  if (/^\d+\.\d+\.\d+$/.test(frameworkVersion) && installed.version !== frameworkVersion) {
    throw new Error(`Expected ${framework}@${frameworkVersion}, installed ${installed.version}.`)
  }
  const installedPackage = await realpath(join(consumer, 'node_modules', ...pkg.name.split('/')))
  if (!installedPackage.startsWith(`${await realpath(consumer)}${sep}`)) throw new Error('Packed package resolved outside its isolated consumer.')
  await verifyAgentDocs(installedPackage)
  run(process.execPath, ['--input-type=module', '--eval', `
    const root = await import(${JSON.stringify(pkg.name)})
    if (typeof root.default !== 'function') throw new Error('Nuxt module default export is missing.')
    for (const entry of ['vue', 'agent-docs', 'style.css', 'structure.css']) {
      const path = import.meta.resolve(${JSON.stringify(pkg.name)} + '/' + entry)
      if (!path.startsWith(new URL('./node_modules/', import.meta.url).href)) throw new Error('Export resolved outside consumer: ' + path)
      await import('node:fs/promises').then(fs => fs.access(new URL(path)))
    }
  `], 'Packed consumer exports failed.')
  await access(join(installedPackage, 'package.json'))

  const commands = framework === 'nuxt'
    ? [['nuxt', 'typecheck'], ['nuxt', 'build']]
    : [['vue-tsc', '--noEmit'], ['vite', 'build']]
  for (const command of commands) runPnpm(['exec', ...command], `Packed consumer ${command.join(' ')} failed.`)
  await verifyJourney()
  if (framework === 'vue') await verifyJourney(true)
  console.log(`Verified mounted ${framework}@${installed.version} consumer of ${pkg.name}@${pkg.version}.`)
}
finally {
  await rm(consumer, { recursive: true, force: true })
}

function readArgument(name) {
  const index = process.argv.indexOf(name)
  if (index !== -1 && (!process.argv[index + 1] || process.argv[index + 1].startsWith('--'))) throw new Error(`Missing value for ${name}.`)
  return index === -1 ? undefined : process.argv[index + 1]
}

function runPnpm(args, fallbackMessage, cwd = consumer) {
  // Reuse pnpm's JS entry when a pnpm script started us; otherwise Windows needs a shell for pnpm.cmd.
  const cli = process.env.npm_execpath
  if (cli?.includes('pnpm')) run(process.execPath, [cli, ...args], fallbackMessage, cwd)
  else run('pnpm', args, fallbackMessage, cwd)
}

function run(command, args, fallbackMessage, cwd = consumer) {
  const shell = command === 'pnpm' && process.platform === 'win32'
  const result = spawnSync(command, args, { cwd, shell, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  if (result.status !== 0) throw new Error([result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n').trim() || fallbackMessage)
}

// The packaged docs index must exist and every page it links must ship in the tarball.
async function verifyAgentDocs(installedPackage) {
  const agent = join(installedPackage, 'dist', 'agent')
  const index = await readFile(join(agent, 'AGENTS.md'), 'utf8')
  const pages = [...index.matchAll(/\]\((\.\/pages\/[^)\s]+\.md)\)/g)].map(match => match[1])
  if (!pages.length) throw new Error('dist/agent/AGENTS.md links no documentation pages.')
  for (const page of pages) await access(join(agent, page))
}

async function verifyJourney(development = false) {
  // Older Nitro treats port 0 as its default, so choose a free port explicitly.
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const address = probe.address()
  probe.close()
  await once(probe, 'close')
  if (!address || typeof address === 'string') throw new Error('Cannot select a packed consumer port.')
  const port = String(address.port)
  const serverArgs = framework === 'nuxt'
    ? ['.output/server/index.mjs']
    : [join(consumer, 'node_modules', 'vite', 'bin', 'vite.js'), ...(development ? [] : ['preview']), '--host', '127.0.0.1', '--port', port, '--strictPort', ...(development ? [] : ['--outDir', join(consumer, 'dist')])]
  const server = spawn(process.execPath, serverArgs, {
    cwd: consumer,
    env: { ...process.env, NITRO_HOST: '127.0.0.1', NITRO_PORT: port },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let browser
  try {
    const url = await new Promise((resolveReady, reject) => {
      let output = ''
      const timeout = setTimeout(() => reject(new Error(`Packed server did not start:\n${output}`)), 30_000)
      const read = (chunk) => {
        output += chunk.toString()
        const address = stripVTControlCharacters(output).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
        if (address) {
          clearTimeout(timeout)
          resolveReady(address)
        }
      }
      server.stdout.on('data', read)
      server.stderr.on('data', read)
      server.once('error', (error) => {
        clearTimeout(timeout)
        reject(error)
      })
      server.once('exit', (code) => {
        clearTimeout(timeout)
        reject(new Error(`Packed server exited ${code}: ${output}`))
      })
    })
    browser = await chromium.launch()
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const errors = []
    page.on('console', (message) => {
      if (message.type() === 'error' || (message.type() === 'warning' && message.text().includes('[Vue warn]'))) {
        errors.push(message.text())
        console.error(message.text())
      }
    })
    page.on('pageerror', (error) => {
      errors.push(error.message)
      console.error(error)
    })
    // A cold Vite optimizer and a reload must share the plugin/SFC injection key.
    for (let visit = 0; visit < (development ? 2 : 1); visit++) {
      const response = visit === 0
        ? await page.goto(url, { waitUntil: 'networkidle' })
        : await page.reload({ waitUntil: 'networkidle' })
      expect(response?.status(), `${development ? 'Development' : 'Production'} consumer response: ${response?.status() === 200 ? 'OK' : await response?.text()}`).toBe(200)
      const start = page.getByRole('button', { name: 'Start tour', exact: true })
      await expect(start).toBeVisible()
      await start.click()
      const dialog = page.getByRole('dialog', { name: 'Welcome', exact: true })
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('[data-tour-part="content"]')).toHaveText(framework === 'vue' ? 'Packed Vue consumer tour' : 'Packed consumer tour')
      await expect(page.locator('[data-tour-part="root"]')).toHaveAttribute('data-motion', 'none')
      await expect(page.getByTestId('step')).toHaveText('welcome')
      await expect(page.locator('[data-tour-target="welcome"]')).toBeVisible()
      await dialog.getByRole('button', { name: 'Finish', exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByRole('status')).toHaveText('completed')
      await expect(start).toBeFocused()
    }
    expect(errors).toEqual([])
  }
  finally {
    await browser?.close()
    if (server.exitCode === null && server.signalCode === null) {
      server.kill('SIGTERM')
      await once(server, 'exit')
    }
  }
}

async function writeNuxtConsumer() {
  await mkdir(join(consumer, 'app', 'tours'), { recursive: true })
  await writeFile(join(consumer, 'nuxt.config.ts'), `export default defineNuxtConfig({
  modules: [${JSON.stringify(pkg.name)}],
  compatibilityDate: '2026-08-29',
  nuxtTour: { motion: 'none' },
})\n`)
  await writeFile(join(consumer, 'tsconfig.json'), '{ "extends": "./.nuxt/tsconfig.json" }\n')
  await writeFile(join(consumer, 'app', 'tours', 'onboarding.ts'), `export default defineTour({
  id: 'onboarding',
  steps: [{ id: 'welcome', target: 'welcome', title: 'Original title', content: 'Packed consumer tour', gap: 16, scroll: { behavior: 'instant' } }],
})\n`)
  await writeFile(join(consumer, 'app', 'type-contract.ts'), `const tour = useNuxtTour('onboarding')
void tour.goTo('welcome')
// @ts-expect-error Unknown discovered tour IDs must remain rejected.
useNuxtTour('unknown')
// @ts-expect-error Step selection must stay specific to this tour.
void tour.goTo('unknown')
export {}\n`)
  await writeFile(join(consumer, 'app', 'app.vue'), `<script setup lang="ts">
const tour = useNuxtTour('onboarding')
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const result = ref('idle')
tour.on('tour:end', event => { result.value = event.reason })
</script>
<template>
  <main>
    <button v-tour-target="'welcome'" :disabled="!mounted" @click="tour.start()">Start tour</button>
    <p role="status">{{ result }}</p>
    <p data-testid="step">{{ tour.currentStepId.value }}</p>
    <TourHost :labels="{ step: () => ({ title: 'Welcome' }) }">
      <template #progress="{ index, total, labels }"><p>{{ labels.progress(index + 1, total) }}</p></template>
      <template #actions="{ controller, pending, labels }"><button :disabled="pending" @click="controller.next()">{{ labels.finish }}</button></template>
    </TourHost>
  </main>
</template>\n`)
}

async function writeVueConsumer() {
  await writeFile(join(consumer, 'tsconfig.json'), `${JSON.stringify({
    compilerOptions: { lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'Bundler', noEmit: true, strict: true, target: 'ES2022' },
    include: ['src'],
  }, null, 2)}\n`)
  await writeFile(join(consumer, 'index.html'), '<div id="app"></div><script type="module" src="/src/main.ts"></script>\n')
  await writeFile(join(consumer, 'vite.config.ts'), `import vue from '@vitejs/plugin-vue'\nexport default { plugins: [vue()] }\n`)
  await writeFile(join(consumer, 'src', 'main.ts'), `import { createApp, defineComponent, h, ref } from 'vue'
import { TourHost, createTourPlugin, defineTour, useTour, useTourTarget } from ${JSON.stringify(`${pkg.name}/vue`)}
import ${JSON.stringify(`${pkg.name}/style.css`)}
import type { TourSectionSlotProps } from ${JSON.stringify(`${pkg.name}/vue`)}
const onboarding = defineTour({
  id: 'onboarding',
  steps: [{ id: 'welcome', target: 'welcome', title: 'Original title', content: 'Packed Vue consumer tour', gap: 16, scroll: { behavior: 'instant' } }],
})
const App = defineComponent({
  setup() {
    const tour = useTour(onboarding)
    const result = ref('idle')
    tour.on('tour:end', event => { result.value = event.reason })
    const target = ref<HTMLButtonElement | null>(null)
    useTourTarget('welcome', target)
    return () => h('main', [
      h('button', { ref: target, 'data-tour-target': 'welcome', onClick: () => tour.start() }, 'Start tour'),
      h('p', { role: 'status' }, result.value),
      h('p', { 'data-testid': 'step' }, tour.currentStepId.value ?? ''),
      h(TourHost, { labels: { step: () => ({ title: 'Welcome' }) } }, {
        progress: ({ index, total, labels }: TourSectionSlotProps) => h('p', labels.progress(index + 1, total)),
        actions: ({ controller, pending, labels }: TourSectionSlotProps) => h('button', { disabled: pending, onClick: () => controller.next() }, labels.finish),
      }),
    ])
  },
})
createApp(App).use(createTourPlugin({ tours: [onboarding], motion: 'none' })).mount('#app')\n`)
  await writeFile(join(consumer, 'src', 'type-contract.ts'), `import { defineTour, useTour } from ${JSON.stringify(`${pkg.name}/vue`)}
const tour = useTour(defineTour({ id: 'typed', steps: [{ id: 'known', title: 'Known', content: 'Type contract' }] }))
void tour.goTo('known')
// @ts-expect-error The Vue entry must retain literal step selection.
void tour.goTo('unknown')\n`)
}
