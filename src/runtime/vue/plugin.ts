import { nextTick } from 'vue'
import type { App, Plugin } from 'vue'
import { cancelledNavigation, duplicatedNavigation, routeLocation, tourNavigationAbort } from '../router'
import type { TourRouterAdapter } from '../router'
import type { MaybePromise, TourDefinition, TourRoute, TourRuntimeOptions } from '../types'
import { tourRuntimeKey } from './injection'
import { createTourTargetDirective } from './tour-target-directive'
import { TourVueRuntime } from './runtime'

export interface TourPluginOptions extends TourRuntimeOptions {
  tours: readonly TourDefinition[]
  router?: VueRouterLike
}

/** The structural part of Vue Router used by the tour runtime. */
export interface VueRouterLike {
  push(route: ReturnType<typeof routeLocation>['location']): unknown
  replace(route: ReturnType<typeof routeLocation>['location']): unknown
  afterEach?(handler: () => void): () => void
  /**
   * Lets the tour return to the page of the current step when no destination can be shown.
   * Without it, the tour can return only to a step that declares a `route`.
   */
  readonly currentRoute?: { readonly value: { readonly fullPath: string } }
}

export type TourPlugin = Plugin

function createVueRouterAdapter(router: VueRouterLike | undefined): TourRouterAdapter | undefined {
  if (!router) return
  let internalNavigations = 0
  let onExternal: (() => void) | undefined
  return {
    currentRoute: () => router.currentRoute?.value.fullPath,
    async navigate(route: TourRoute, signal: AbortSignal) {
      if (signal.aborted) throw tourNavigationAbort()
      const { location, replace } = routeLocation(route)
      const navigate = replace ? router.replace : router.push
      internalNavigations += 1
      try {
        const failure = await navigate.call(router, location)
        if (signal.aborted) throw tourNavigationAbort()
        const failureType = failure instanceof Error && 'type' in failure ? failure.type : undefined
        // Another navigation replaced this one, so it is not a failed route.
        if (failureType === cancelledNavigation) onExternal?.()
        if (failure instanceof Error && failureType !== duplicatedNavigation) throw failure
        await nextTick()
      }
      finally {
        internalNavigations -= 1
      }
    },
    subscribe: router.afterEach
      ? (onExternalNavigation) => {
          onExternal = onExternalNavigation
          return router.afterEach!((_to?: unknown, from?: { readonly matched?: readonly unknown[] }) => {
            // The router opens the first page after mount. The user did not leave a page.
            const opensFirstPage = from?.matched?.length === 0
            if (internalNavigations === 0 && !opensFirstPage) onExternalNavigation()
          })
        }
      : undefined,
  }
}

export function installTour(
  app: App,
  options: TourPluginOptions,
  runWithContext: <Value>(callback: () => MaybePromise<Value>) => MaybePromise<Value>
    = callback => app.runWithContext(callback),
  routerAdapter: TourRouterAdapter | undefined = createVueRouterAdapter(options.router),
): TourVueRuntime {
  const runtime = new TourVueRuntime(
    options.tours,
    options,
    routerAdapter,
    runWithContext,
  )
  app.provide(tourRuntimeKey, runtime)
  app.directive('tour-target', createTourTargetDirective(runtime.targets))
  app.onUnmount(() => runtime.dispose())
  return runtime
}

export function createTourPlugin(options: TourPluginOptions): TourPlugin {
  return {
    install(app: App) {
      installTour(app, options)
    },
  }
}
