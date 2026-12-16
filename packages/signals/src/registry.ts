import { createBrowserCollector } from "./collectors/browser";
import { createCapabilitiesCollector } from "./collectors/capabilities";
import { createDisplayCollector } from "./collectors/display";
import { createLocaleCollector } from "./collectors/locale";
import { createRuntimeCollector } from "./collectors/runtime";
import { createStorageCollector } from "./collectors/storage";
import type { SignalCollector } from "./contracts/types";

export const BUILT_IN_COLLECTOR_NAMES = [
  "browser",
  "capabilities",
  "display",
  "locale",
  "runtime",
  "storage",
] as const;

export type BuiltInCollectorName = (typeof BUILT_IN_COLLECTOR_NAMES)[number];

export type CollectorFactory = () => SignalCollector<unknown>;

/**
 * Maps collector names to factories. Factories are used rather than shared
 * instances so each `collect()` call gets fresh collector state.
 */
export class CollectorRegistry {
  readonly #factories = new Map<string, CollectorFactory>();

  register(name: string, factory: CollectorFactory): this {
    this.#factories.set(name, factory);
    return this;
  }

  has(name: string): boolean {
    return this.#factories.has(name);
  }

  names(): string[] {
    return [...this.#factories.keys()];
  }

  create(name: string): SignalCollector | undefined {
    return this.#factories.get(name)?.();
  }
}

/**
 * Registry populated with the built-in collectors. Applications that need
 * custom collectors can register additional entries on this instance or
 * build their own `CollectorRegistry`.
 */
export function createDefaultRegistry(): CollectorRegistry {
  return new CollectorRegistry()
    .register("browser", createBrowserCollector)
    .register("capabilities", createCapabilitiesCollector)
    .register("display", createDisplayCollector)
    .register("locale", createLocaleCollector)
    .register("runtime", createRuntimeCollector)
    .register("storage", createStorageCollector);
}
