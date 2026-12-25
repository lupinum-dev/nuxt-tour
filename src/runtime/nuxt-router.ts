import { nextTick } from 'vue'
import type { NuxtApp } from '#app'
import type { RouteLocationNormalized, Router } from 'vue-router'
import { waitForAnimationFrames } from './frames'
import { cancelledNavigation, duplicatedNavigation, routeLocation, tourNavigationAbort } from './router'
import type { TourRouterAdapter } from './router'

const routeSettlementTimeout = 10_000
// Nuxt never ends the transition of a page with more than one root element. The next page can be
// open already, so the tour continues.
const transitionTimeout = 2_000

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
  let onExternal: (() => void) | undefined
  // A redirect (a moved page, a language prefix) still leads to the step.
  const leadsTo = (route: RouteLocationNormalized, fullPath: string) =>
    route.fullPath === fullPath || route.redirectedFrom?.fullPath === fullPath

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
        if (!leadsTo(router.currentRoute.value, destination.fullPath)) return
        pageFinished = true
        resolvePage()
      })
      const stopTransitionFinish = nuxtApp.hook('page:transition:finish', () => {
        if (leadsTo(router.currentRoute.value, destination.fullPath)) resolveTransition()
      })

      expectedDestination = destination.fullPath
      try {
        const failure = await (replace ? router.replace(location) : router.push(location))
        if (signal.aborted) throw tourNavigationAbort()
        // The router resolves with a value only when the navigation failed.
        // Another navigation replaced this one, so it is not a failed route.
        if (failure?.type === cancelledNavigation) onExternal?.()
        // A redirect to the open page is a duplicate: the tour is already there.
        const alreadyThere = failure?.type === duplicatedNavigation
        if (failure && !alreadyThere) throw failure
        if (!alreadyThere && !leadsTo(router.currentRoute.value, destination.fullPath)) {
          throw tourNavigationAbort('The tour route was superseded by another navigation.')
        }

        // Let Nuxt start a Suspense cycle before deciding whether one exists.
        await nextTick()
        await nextTick()
        if (pageStarted && !pageFinished) {
          await waitForSettlement(pageSettled, signal, 'the destination page')
        }

        const routeTransition = router.currentRoute.value.meta.pageTransition
        const hasTransition = routeTransition === false
          ? false
          : Boolean(routeTransition ?? integration.pageTransition)
        // Query/hash changes can reuse a page even with a global transition.
        // Nuxt itself also knows layout transitions and the `transition` prop of NuxtPage.
        const transition = nuxtApp['~transitionPromise'] ?? (hasTransition && pageStarted ? transitionSettled : undefined)
        if (transition) {
          const limit = new Promise<void>(resolve => globalThis.setTimeout(resolve, transitionTimeout))
          await waitForSettlement(Promise.race([transition, limit]), signal, 'the destination page transition')
        }
        // Nuxt moves the new page to the top one frame after it settles. The tour scrolls after that,
        // or the page would leave a target below the first screen again.
        await waitForAnimationFrames(2)
      }
      finally {
        stopPageStart()
        stopPageFinish()
        stopTransitionFinish()
        if (expectedDestination === destination.fullPath) expectedDestination = null
      }
    },

    subscribe(onExternalNavigation) {
      onExternal = onExternalNavigation
      return router.afterEach((to, _from, failure) => {
        if (failure || (expectedDestination && leadsTo(to, expectedDestination))) return
        onExternalNavigation()
      })
    },
  }
}
