import { nextTick } from 'vue'
import type { NuxtApp } from '#app'
import type { Router } from 'vue-router'
import { routeLocation, tourNavigationAbort } from './router'
import type { TourRouterAdapter } from './router'

const routeSettlementTimeout = 10_000

export interface NuxtTourIntegrationOptions {
  readonly pageTransition: boolean
}

function waitForSettlement(
  promise: Promise<void>,
  signal: AbortSignal,
  label: string,
): Promise<void> {
  if (signal.aborted) return Promise.reject(tourNavigationAbort())
  return new Promise<void>((resolve, reject) => {
    const timeout = globalThis.setTimeout(() => {
      cleanup()
      reject(new Error(`[nuxt-tour] Timed out while waiting for ${label}.`))
    }, routeSettlementTimeout)
    const abort = () => {
      cleanup()
      reject(tourNavigationAbort())
    }
    const cleanup = () => {
      globalThis.clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
    }
    signal.addEventListener('abort', abort, { once: true })
    void promise.then(() => {
      cleanup()
      resolve()
    }, (error) => {
      cleanup()
      reject(error)
    })
  })
}

/** Owns all Nuxt-specific routing lifecycle and settlement behavior. */
export function createNuxtRouterAdapter(
  router: Router,
  nuxtApp: NuxtApp,
  integration: NuxtTourIntegrationOptions,
): TourRouterAdapter {
  let expectedDestination: string | null = null

  return {
    currentRoute: () => router.currentRoute.value.fullPath,

    async navigate(route, signal) {
      if (signal.aborted) throw tourNavigationAbort()
      const { location, replace } = routeLocation(route)
      const destination = router.resolve(location)
      if (destination.fullPath === router.currentRoute.value.fullPath) return

      let pageStarted = false
      let pageFinished = false
      let resolvePage!: () => void
      let resolveTransition!: () => void
      const pageSettled = new Promise<void>((resolve) => {
        resolvePage = resolve
      })
      const transitionSettled = new Promise<void>((resolve) => {
        resolveTransition = resolve
      })
      const stopPageStart = nuxtApp.hook('page:start', () => {
        pageStarted = true
      })
      const stopPageFinish = nuxtApp.hook('page:finish', () => {
        if (router.currentRoute.value.fullPath !== destination.fullPath) return
        pageFinished = true
        resolvePage()
      })
      const stopTransitionFinish = nuxtApp.hook('page:transition:finish', () => {
        if (router.currentRoute.value.fullPath === destination.fullPath) resolveTransition()
      })

      expectedDestination = destination.fullPath
      try {
        const failure = await (replace ? router.replace(location) : router.push(location))
        // The router resolves with a value only when the navigation failed. No runtime import of
        // vue-router for this: Nuxt 5 does not install it for an app without pages.
        if (failure) throw failure
        if (signal.aborted) throw tourNavigationAbort()
        if (router.currentRoute.value.fullPath !== destination.fullPath) {
          throw tourNavigationAbort('The tour route was superseded by another navigation.')
        }

        // Let Nuxt start a Suspense cycle before deciding whether one exists.
        await nextTick()
        await nextTick()
        if (pageStarted && !pageFinished) {
          await waitForSettlement(pageSettled, signal, 'the destination page')
        }

        const routeTransition = destination.meta.pageTransition
        const hasTransition = routeTransition === false
          ? false
          : Boolean(routeTransition ?? integration.pageTransition)
        // Query/hash changes can reuse a page even with a global transition.
        if (hasTransition && pageStarted) {
          await waitForSettlement(transitionSettled, signal, 'the destination page transition')
        }
        await nextTick()
      }
      finally {
        stopPageStart()
        stopPageFinish()
        stopTransitionFinish()
        if (expectedDestination === destination.fullPath) expectedDestination = null
      }
    },

    subscribe(onExternalNavigation) {
      return router.afterEach((to, _from, failure) => {
        if (failure || (expectedDestination && to.fullPath === expectedDestination)) return
        onExternalNavigation()
      })
    },
  }
}
