import { computed, nextTick, shallowReadonly, shallowRef } from 'vue'
import type { ComputedRef, ShallowRef } from 'vue'
import { TourRuntime } from '../controller'
import { TourError } from '../errors'
import type { TourRegistry } from '@lupinum/nuxt-tour/registry'
import type { TourRouterAdapter } from '../router'
import { createTourScroller, needsTourScroll, usesSmoothScroll } from '../scroll'
import { normalizeTourRuntimeOptions } from '../options'
import { canTravelBetween } from './spotlight-motion'
import { TourTargetRegistry } from '../targets'
import type {
  MaybePromise,
  TourController,
  TourDefinition,
  TourPresentation,
  TourRuntimeOptions,
  TourStepId,
} from '../types'

interface PendingVisualStep {
  transitionId: string
  resolve: () => void
  reject: (error: unknown) => void
  stopAbort: () => void
}

export type TourScene
  = | { readonly phase: 'hidden' }
    | {
      readonly phase: 'covering'
      readonly presentation: TourPresentation<Element> | null
      readonly target: Element | null
      readonly travel?: boolean
    }
    | {
      readonly phase: 'moving'
      readonly presentation: TourPresentation<Element>
      readonly target: Element | null
      readonly travel?: boolean
    }
    | {
      readonly phase: 'revealing' | 'active'
      readonly presentation: TourPresentation<Element>
      readonly target: Element | null
      readonly travel?: boolean
    }

function abortError(): Error {
  return new DOMException('The tour transition was aborted.', 'AbortError')
}

function reportError(error: unknown): void {
  if (typeof globalThis.reportError === 'function') globalThis.reportError(error)
  else console.error('[nuxt-tour] Failed to cancel the active tour.', error)
}

export class TourVueRuntime {
  readonly motion: 'auto' | 'none'
  readonly #scroller = createTourScroller()
  readonly targets = new TourTargetRegistry()
  readonly scene: Readonly<ShallowRef<TourScene>>
  /** True while the tour's own scroll moves a target into view. */
  readonly scrolling: Readonly<ShallowRef<boolean>>
  readonly presentation: ComputedRef<TourPresentation<Element> | null>
  readonly #controller: TourRuntime<Element>
  readonly #scene: ShallowRef<TourScene>
  readonly #scrolling = shallowRef(false)
  #scrollOperation: object | undefined
  #hostCount = 0
  #pendingPresentation: PendingVisualStep | null = null
  #pendingCover: PendingVisualStep | null = null
  #returnFocus: HTMLElement | null = null
  #stopRouter: (() => void) | undefined

  constructor(
    definitions: readonly TourDefinition[],
    options: TourRuntimeOptions = {},
    router?: TourRouterAdapter,
    runWithContext?: <Value>(callback: () => MaybePromise<Value>) => MaybePromise<Value>,
  ) {
    this.motion = normalizeTourRuntimeOptions(options).motion
    const scene = shallowRef<TourScene>({ phase: 'hidden' })
    this.scene = shallowReadonly(scene)
    this.#scene = scene
    this.scrolling = shallowReadonly(this.#scrolling)
    this.presentation = computed(() => (
      scene.value.phase === 'hidden' ? null : scene.value.presentation
    ))

    const waitForCover = (transitionId: string, signal: AbortSignal): Promise<void> => (
      new Promise<void>((resolve, reject) => {
        const abort = () => {
          if (this.#pendingCover?.transitionId === transitionId) this.#pendingCover = null
          reject(abortError())
        }
        this.#pendingCover = {
          transitionId,
          resolve,
          reject,
          stopAbort: () => signal.removeEventListener('abort', abort),
        }
        if (signal.aborted) abort()
        else signal.addEventListener('abort', abort, { once: true })
      })
    )

    const coverCurrent = async (signal: AbortSignal, destination?: Element | null) => {
      const current = scene.value
      if (current.phase !== 'active' && current.phase !== 'revealing') {
        await nextTick()
        if (signal.aborted) throw abortError()
        return
      }

      const covered = waitForCover(current.presentation.transitionId, signal)
      scene.value = {
        phase: 'moving',
        presentation: current.presentation,
        target: destination ?? current.target,
        travel: Boolean(destination),
      }
      await covered
    }

    const setTransitionTarget = async (target: Element) => {
      const current = scene.value
      if (current.phase === 'moving' || current.phase === 'covering') {
        scene.value = { ...current, target }
      }
      await nextTick()
    }

    this.#controller = new TourRuntime(definitions, {
      begin: async (context) => {
        this.#returnFocus = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
        // A page can start the tour in onMounted(), before the TourHost next to it has mounted.
        if (this.#hostCount === 0) await nextTick()
        if (context.signal.aborted) throw abortError()
        if (this.#hostCount === 0) {
          throw new TourError('HOST_NOT_FOUND', 'TourHost must be mounted before a tour starts.', {
            tourId: context.tourId,
            stepId: context.stepId,
          })
        }
        scene.value = { phase: 'covering', presentation: null, target: null }
        await nextTick()
        if (context.signal.aborted) throw abortError()
      },
      runWithContext,
      navigate: router
        ? async (route, signal) => {
          this.#scroller.stop()
          await coverCurrent(signal)
          await router.navigate(route, signal)
        }
        : undefined,
      currentRoute: router?.currentRoute,
      registeredTargets: () => this.targets.ids,
      resolveTarget: (target, resolveOptions) => this.targets.wait(target, resolveOptions),
      scroll: async (target, scrollOptions, signal, scrollTarget) => {
        this.#scroller.stop()
        const scrolled = scrollTarget ?? target
        if (!needsTourScroll(scrolled, scrollOptions)) return
        const options: ScrollIntoViewOptions = {
          ...scrollOptions,
          behavior: this.motion === 'none' ? 'instant' : scrollOptions.behavior ?? 'smooth',
        }
        const view = scrolled.ownerDocument.defaultView
        const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
        // An aborted scroll can settle after its replacement starts.
        const operation = {}
        this.#scrollOperation = operation
        this.#scrolling.value = true
        try {
          if (reduced || !usesSmoothScroll(scrolled, options.behavior)) {
            // An instant jump must not carry the old card to a page region
            // where its target no longer exists. Close it first.
            await coverCurrent(signal)
            await setTransitionTarget(target)
            await this.#scroller.scroll(scrolled, options, signal)
            return
          }
          // Smooth scrolling starts slowly, so the old step closes while the
          // page begins to move.
          await Promise.all([
            coverCurrent(signal).then(() => setTransitionTarget(target)),
            this.#scroller.scroll(scrolled, options, signal),
          ])
        }
        finally {
          if (this.#scrollOperation === operation) this.#scrolling.value = false
        }
      },
      show: async (nextPresentation) => {
        if (!nextPresentation.target || nextPresentation.step.scroll === false) this.#scroller.stop()
        const previous = scene.value
        const travel = this.motion !== 'none' && (previous.phase === 'active' || previous.phase === 'revealing')
          && canTravelBetween(previous.target, nextPresentation.target)
        await coverCurrent(nextPresentation.signal, travel ? nextPresentation.target : null)
        scene.value = {
          phase: 'covering',
          presentation: nextPresentation,
          target: nextPresentation.target,
          travel,
        }
        await new Promise<void>((resolve, reject) => {
          const abort = () => {
            if (this.#pendingPresentation?.transitionId === nextPresentation.transitionId) {
              this.#pendingPresentation = null
            }
            reject(abortError())
          }
          this.#pendingPresentation = {
            transitionId: nextPresentation.transitionId,
            resolve,
            reject,
            stopAbort: () => nextPresentation.signal.removeEventListener('abort', abort),
          }
          if (nextPresentation.signal.aborted) abort()
          else nextPresentation.signal.addEventListener('abort', abort, { once: true })
        })
      },
      hide: () => {
        this.#scroller.stop()
        scene.value = { phase: 'hidden' }
      },
      end: () => {
        this.#scroller.stop()
        scene.value = { phase: 'hidden' }
        const returnFocus = this.#returnFocus
        this.#returnFocus = null
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
      },
    }, options)
    this.#stopRouter = router?.subscribe?.(() => {
      void this.#controller.cancelActive('route-changed').catch(reportError)
    })
  }

  controller<Definition extends TourDefinition>(
    definition: Definition,
  ): TourController<TourStepId<Definition>>
  controller<Id extends keyof TourRegistry & string>(
    id: Id,
  ): TourController<TourStepId<TourRegistry[Id]>>
  controller(id: string): TourController
  controller(definitionOrId: TourDefinition | string): TourController {
    return typeof definitionOrId === 'string'
      ? this.#controller.controller(definitionOrId)
      : this.#controller.controller(definitionOrId)
  }

  cancelActive(reason?: string): Promise<void> {
    return this.#controller.cancelActive(reason)
  }

  targetDisconnected(transitionId: string): Promise<void> {
    return this.#controller.recoverTarget(transitionId)
  }

  dispose(): void {
    this.#scroller.stop()
    this.#stopRouter?.()
    this.#stopRouter = undefined
    void this.#controller.cancelActive('app-unmounted').catch(reportError)
  }

  registerHost(): () => void {
    this.#hostCount += 1
    if (this.#hostCount > 1) {
      this.#hostCount -= 1
      throw new TourError('INVALID_DEFINITION', 'Only one TourHost can be mounted in an application.')
    }
    return () => {
      this.#hostCount = Math.max(0, this.#hostCount - 1)
      if (this.#hostCount === 0) {
        this.#rejectPendingVisualStep(this.#pendingCover, 'TourHost was removed before the current spotlight closed.')
        this.#pendingCover = null
        this.#rejectPendingVisualStep(this.#pendingPresentation, 'TourHost was removed before the step became ready.')
        this.#pendingPresentation = null
        void this.#controller.cancelActive('host-removed').catch(reportError)
      }
    }
  }

  covered(transitionId: string): void {
    if (this.#pendingCover?.transitionId !== transitionId) return
    this.#pendingCover.stopAbort()
    this.#pendingCover.resolve()
    this.#pendingCover = null
  }

  reveal(transitionId: string): void {
    const current = this.#scene.value
    if (current.phase !== 'covering' || current.presentation?.transitionId !== transitionId) return
    this.#scene.value = {
      phase: 'revealing',
      presentation: current.presentation,
      target: current.target,
      travel: current.travel,
    }
  }

  ready(transitionId: string): void {
    if (this.#pendingPresentation?.transitionId !== transitionId) return
    const current = this.#scene.value
    if (current.phase === 'revealing' && current.presentation.transitionId === transitionId) {
      this.#scene.value = { ...current, phase: 'active' }
    }
    this.#pendingPresentation.stopAbort()
    this.#pendingPresentation.resolve()
    this.#pendingPresentation = null
  }

  fail(transitionId: string, error: unknown): void {
    if (this.#pendingPresentation?.transitionId !== transitionId) return
    this.#pendingPresentation.stopAbort()
    this.#pendingPresentation.reject(error)
    this.#pendingPresentation = null
  }

  #rejectPendingVisualStep(pending: PendingVisualStep | null, message: string): void {
    if (!pending) return
    pending.stopAbort()
    pending.reject(new TourError('HOST_NOT_FOUND', message))
  }
}
