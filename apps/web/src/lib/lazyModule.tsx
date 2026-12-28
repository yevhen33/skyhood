import { lazy, type ComponentType, type ReactElement } from 'react';

/** The code of a part of the app could not be downloaded. */
export class ModuleLoadError extends Error {
  /** Failures in a row, this one included. */
  readonly attempts: number;

  constructor(attempts: number, cause: unknown) {
    super('Failed to load a part of the app', { cause });
    this.name = 'ModuleLoadError';
    this.attempts = attempts;
  }
}

const renewals = new Set<() => void>();

/**
 * Like lazy(), but a failed download can be tried again after resetFailedModules(): React remembers
 * the failure of a lazy component for good, so a retry needs a new one.
 */
export function lazyModule<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>
): ComponentType<P> {
  let attempts = 0;
  const create = () =>
    lazy(async () => {
      try {
        const module = await load();
        attempts = 0;
        return module;
      } catch (error) {
        attempts += 1;
        renewals.add(renew);
        throw new ModuleLoadError(attempts, error);
      }
    });
  let Current: ComponentType<P> = create();
  function renew(): void {
    Current = create();
  }
  return function LazyModule(props: P): ReactElement {
    return <Current {...props} />;
  };
}

/** Lets the parts that failed to load try again the next time they are shown. */
export function resetFailedModules(): void {
  renewals.forEach(renew => renew());
  renewals.clear();
}

/**
 * Some browsers remember a failed file until the page is reloaded, and after a deployment an old
 * page asks for files that are gone. Only after a click, so the page can't keep reloading itself.
 */
export function needsReload(error: unknown): boolean {
  return error instanceof ModuleLoadError && error.attempts > 1 && navigator.onLine;
}
