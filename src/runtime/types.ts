import type { Component, Ref } from 'vue'

export type { TourRegistry, TourTargetId } from '@lupinum/nuxt-tour/registry'

export type MaybePromise<T> = T | Promise<T>

export type TourPlacement
  = | 'top'
    | 'top-start'
    | 'top-end'
    | 'right'
    | 'right-start'
    | 'right-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'left'
    | 'left-start'
    | 'left-end'

export type TourMissingTarget = 'error' | 'skip'
export type TourMotion = 'auto' | 'none'
export type TourInteraction = 'modal' | 'target' | 'page'

export type TourRouteValue = string | number | null
export type TourRouteParamsValue = TourRouteValue | readonly (string | number)[]
export type TourRouteQueryValue = TourRouteValue | readonly TourRouteValue[]

export type TourRoute
  = | string
    | Readonly<{
      name: string | symbol
      path?: never
      params?: Readonly<Record<string, TourRouteParamsValue>>
      query?: Readonly<Record<string, TourRouteQueryValue>>
      hash?: string
      replace?: boolean
    }>
    | Readonly<{
      path: string
      name?: never
      params?: never
      query?: Readonly<Record<string, TourRouteQueryValue>>
      hash?: string
      replace?: boolean
    }>

/** A route, or a function that returns it when the tour moves to the step. */
export type TourStepRoute = TourRoute | ((context: TourStepContext) => MaybePromise<TourRoute>)

interface TourTargetOptions {
  readonly timeout?: number
  readonly missing?: TourMissingTarget
}

export type TourTarget
  = | string
    | ({ readonly id: string, readonly selector?: never } & TourTargetOptions)
    | ({ readonly selector: string, readonly id?: never } & TourTargetOptions)

export interface TourStepContext {
  readonly signal: AbortSignal
  readonly tourId: string
  readonly stepId: string
}

interface TourStepBase {
  readonly id: string
  readonly target?: TourTarget
  readonly scrollTarget?: TourTarget
  readonly route?: TourStepRoute
  readonly content: string | Component
  readonly placement?: TourPlacement
  readonly scroll?: false | Readonly<ScrollIntoViewOptions>
  readonly interaction?: TourInteraction
  readonly when?: (context: TourStepContext) => MaybePromise<boolean>
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- prepare may omit a cleanup function.
  readonly prepare?: (context: TourStepContext) => MaybePromise<void | (() => void)>
}

type NamedTourStep
  = | { readonly title: string, readonly ariaLabel?: string }
    | { readonly title?: undefined, readonly ariaLabel: string }

type TourSpacing
  = | { readonly gap?: number, readonly offset?: never }
    | { readonly offset?: number, readonly gap?: never }

export type TourStep = TourStepBase & NamedTourStep & TourSpacing
export type TourSteps = readonly [TourStep, ...TourStep[]]

export interface TourDefinition<
  Id extends string = string,
  Steps extends TourSteps = TourSteps,
> {
  readonly id: Id
  readonly steps: Steps
}

export type TourId<Definition extends TourDefinition> = Definition['id']
export type TourStepId<Definition extends TourDefinition> = Definition['steps'][number]['id']

export interface TourStartOptions<StepId extends string = string> {
  readonly at?: StepId
  readonly replace?: boolean
}

export type TourEndReason = 'completed' | 'skipped' | 'cancelled'

interface TourEventBase {
  readonly tourId: string
}

export interface TourEventMap<StepId extends string = string> {
  'tour:start': TourEventBase
  'step:before': TourEventBase & { readonly stepId: StepId, readonly index: number }
  'step:show': TourEventBase & { readonly stepId: StepId, readonly index: number }
  'step:leave': TourEventBase & { readonly stepId: StepId, readonly index: number }
  'target:missing': TourEventBase & {
    readonly stepId: StepId
    readonly index: number
    readonly target: TourTarget
    readonly timeout: number
    readonly behavior: TourMissingTarget
  }
  'tour:end': TourEventBase & { readonly reason: TourEndReason, readonly cancelReason?: string }
  'tour:error': TourEventBase & { readonly error: unknown }
}

export type TourEventType = keyof TourEventMap
export type TourEvent<StepId extends string = string> = {
  [Type in TourEventType]: TourEventMap<StepId>[Type] & { type: Type }
}[TourEventType]

export interface TourController<StepId extends string = string> {
  isActive: Readonly<Ref<boolean>>
  currentStep: Readonly<Ref<(TourStep & { readonly id: StepId }) | null>>
  currentStepId: Readonly<Ref<StepId | null>>
  index: Readonly<Ref<number>>
  total: Readonly<Ref<number>>
  pending: Readonly<Ref<boolean>>
  start: (options?: TourStartOptions<StepId>) => Promise<void>
  next: () => Promise<void>
  previous: () => Promise<void>
  goTo: (stepId: StepId) => Promise<void>
  skip: () => Promise<void>
  cancel: (reason?: string) => Promise<void>
  on: {
    <Type extends TourEventType>(
      type: Type,
      handler: (event: TourEventMap<StepId>[Type] & { type: Type }) => void,
    ): () => void
    (type: '*', handler: (event: TourEvent<StepId>) => void): () => void
  }
}

export interface TourRuntimeOptions {
  readonly motion?: TourMotion
  readonly targetTimeout?: number
  readonly missingTarget?: TourMissingTarget
}

export interface TourStepLabels {
  readonly title?: string
  readonly ariaLabel?: string
}

export interface TourLabels {
  /** Reactive presentation labels; omit fields to retain the definition values. */
  step?: (context: { readonly tourId: string, readonly step: TourStep }) => TourStepLabels
  previous: string
  next: string
  finish: string
  skip: string
  close: string
  pending: string
  progress: (current: number, total: number) => string
}

export interface TourCardSlotProps {
  readonly tourId: string
  readonly title?: string
  readonly ariaLabel: string
  readonly step: TourStep
  readonly controller: TourController
  readonly index: number
  readonly total: number
  readonly titleId?: string
  readonly descriptionId: string
  readonly pending: boolean
}

export interface TourSectionSlotProps extends TourCardSlotProps {
  readonly labels: Readonly<TourLabels>
}

export interface TourPresentation<ResolvedTarget = unknown> {
  definition: TourDefinition
  step: TourStep
  index: number
  target: ResolvedTarget | null
  transitionId: string
  signal: AbortSignal
}

export interface TourRuntimeAdapter<ResolvedTarget = unknown> {
  begin?: (context: TourStepContext) => MaybePromise<void>
  runWithContext?: <Value>(callback: () => MaybePromise<Value>) => MaybePromise<Value>
  navigate?: (route: TourRoute, signal: AbortSignal) => Promise<void>
  /** Where the application is now, when the router can tell. */
  currentRoute?: () => TourRoute | undefined
  /** Semantic target IDs for diagnostics. */
  registeredTargets?: () => readonly string[]
  resolveTarget: (
    target: TourTarget,
    options: { signal: AbortSignal, timeout: number },
  ) => Promise<ResolvedTarget | null>
  scroll?: (
    target: ResolvedTarget,
    options: Readonly<ScrollIntoViewOptions>,
    signal: AbortSignal,
    scrollTarget?: ResolvedTarget,
  ) => MaybePromise<void>
  show: (presentation: TourPresentation<ResolvedTarget>) => Promise<void>
  hide?: (presentation: Omit<TourPresentation<ResolvedTarget>, 'signal'>) => MaybePromise<void>
  end?: (reason: TourEndReason | 'error') => MaybePromise<void>
}
