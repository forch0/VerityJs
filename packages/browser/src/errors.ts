/**
 * Thrown synchronously when SDK configuration is invalid. Construction-time
 * failures are loud on purpose: a silently ignored option would produce a
 * report that does not match what the application asked for.
 */
export class VerityConfigError extends Error {
  readonly code = "ERR_CONFIG";
  /** The configuration field that failed validation, when identifiable. */
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "VerityConfigError";
    if (field !== undefined) {
      this.field = field;
    }
  }
}
