export { Verity } from "./verity";
export { VerityConfigError } from "./errors";
export { SDK_VERSION, SCHEMA_VERSION } from "./version";
export {
  DEFAULT_COLLECTION_TIMEOUT_MS,
  DEFAULT_PER_COLLECTOR_TIMEOUT_MS,
  MAX_TIMEOUT_MS,
} from "./config";
export type { VerityConfig, ResolvedVerityConfig } from "./config";
export type { VerityReport } from "./report";

export type {
  CollectionStatus,
  SignalErrorCode,
  SignalResult,
  SignalCollector,
  CollectorContext,
  CollectorRegistry,
  BuiltInCollectorName,
  BrowserSignalValue,
  BrowserFamily,
  CapabilitiesSignalValue,
  DisplaySignalValue,
  LocaleSignalValue,
  RuntimeSignalValue,
  StorageSignalValue,
  StorageAvailability,
} from "@verityjs/signals";

export type {
  Assessment,
  AssessmentFinding,
  AssessmentRule,
  AssessmentOptions,
  Severity,
  SeverityWeights,
  LevelThresholds,
} from "@verityjs/assessment";

export { TransportError } from "@verityjs/transport";
export type { TransportOptions, TransportResult, TransportErrorCode } from "@verityjs/transport";
