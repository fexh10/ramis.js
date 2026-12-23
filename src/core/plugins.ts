export interface RamisPluginContext {
  readonly signal: AbortSignal
  /** Schedule a slide, fragment and layout refresh after content has committed. */
  invalidate(): void
}

export interface RamisPluginInstance {
  initialize(context: RamisPluginContext): void | Promise<void>
  dispose?(): void | Promise<void>
}

export interface RamisPlugin<
  Instance extends RamisPluginInstance = RamisPluginInstance,
> {
  readonly id: string
  load(signal: AbortSignal): Instance | Promise<Instance>
}

export interface RamisPluginError {
  readonly pluginId: string
  readonly phase: 'registration' | 'load' | 'initialize' | 'dispose'
  readonly error: unknown
}
