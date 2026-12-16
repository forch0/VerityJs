export type {
  CollectionStatus,
  SignalErrorCode,
  SignalResult,
  CollectorContext,
  SignalCollector,
} from "./contracts/types";

export { successResult, failureResult, isValidStatus, nowMs } from "./contracts/results";

export {
  getNavigator,
  getWindow,
  getDocument,
  getScreen,
  isDeniedError,
  isUnsupportedError,
  errorName,
} from "./contracts/environment";

export { runCollector, runCollectors } from "./executor";
export type { RunCollectorOptions, RunCollectorsOptions } from "./executor";

export { CollectorRegistry, createDefaultRegistry, BUILT_IN_COLLECTOR_NAMES } from "./registry";
export type { BuiltInCollectorName, CollectorFactory } from "./registry";

export { createBrowserCollector, parseUserAgent } from "./collectors/browser";
export type { BrowserFamily, BrowserSignalValue } from "./collectors/browser";

export { createCapabilitiesCollector } from "./collectors/capabilities";
export type { CapabilitiesSignalValue } from "./collectors/capabilities";

export { createDisplayCollector } from "./collectors/display";
export type { DisplaySignalValue } from "./collectors/display";

export { createLocaleCollector } from "./collectors/locale";
export type { LocaleSignalValue } from "./collectors/locale";

export { createRuntimeCollector } from "./collectors/runtime";
export type { RuntimeSignalValue } from "./collectors/runtime";

export { createStorageCollector } from "./collectors/storage";
export type { StorageAvailability, StorageSignalValue } from "./collectors/storage";
