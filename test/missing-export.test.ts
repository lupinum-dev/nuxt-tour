import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadNuxt } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import NuxtTour from '../src/module'

describe('tour file without a default export', () => {
  let rootDir: string

  beforeAll(async () => {
    rootDir = await mkdtemp(fileURLToPath(new URL('./fixtures/empty-tour-', import.meta.url)))
    await mkdir(join(rootDir, 'app/tours'), { recursive: true })
    await writeFile(join(rootDir, 'app/tours/empty.ts'), '')
  })

  afterAll(() => rm(rootDir, { recursive: true, force: true }))

  async function withNuxt<Result>(dev: boolean, run: (nuxt: Nuxt) => Promise<Result>): Promise<Result> {
    const nuxt = await loadNuxt({ cwd: rootDir, dev, overrides: { modules: [NuxtTour] } })
    try {
      return await run(nuxt)
    }
    finally {
      await nuxt.close()
    }
  }

  it('stops a build and says which export is missing', async () => {
    await expect(withNuxt(false, async nuxt => nuxt.callHook('build:before')))
      .rejects.toThrow('Tour file empty in app/tours has no default export. Add: export default')
  })

  it('lets the dev server link the file, so the registry check can name it', async () => {
    const registry = await withNuxt(true, async (nuxt) => {
      const template = nuxt.options.build.templates.find(entry => entry.filename === 'nuxt-tour/registry.mjs')
      return await template!.getContents!({ nuxt } as never)
    })

    // A default import would fail to link in the browser before any check runs.
    expect(registry).toMatch(/^import \* as module0 from ".*\/empty\.ts"$/mu)
  })
})
