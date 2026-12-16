/**
 * Safe accessors for browser globals.
 *
 * The SDK runs in browsers but is imported and type-checked in Node test
 * environments. Every global lookup goes through these helpers so that module
 * import never touches a browser API and a missing global is a normal,
 * reportable condition rather than a thrown ReferenceError.
 */

export function getNavigator(): Navigator | undefined {
  return typeof navigator === "undefined" ? undefined : navigator;
}

export function getWindow(): Window | undefined {
  return typeof window === "undefined" ? undefined : window;
}

export function getDocument(): Document | undefined {
  return typeof document === "undefined" ? undefined : document;
}

export function getScreen(): Screen | undefined {
  return typeof screen === "undefined" ? undefined : screen;
}

/**
 * Returns true when `error` looks like a permission/policy refusal rather than
 * an ordinary failure. Browsers disagree on exact exception types, so we match
 * on the stable `name` property.
 */
export function isDeniedError(error: unknown): boolean {
  const name = errorName(error);
  return name === "SecurityError" || name === "NotAllowedError" || name === "NotPermittedError";
}

export function isUnsupportedError(error: unknown): boolean {
  const name = errorName(error);
  return name === "NotSupportedError" || name === "NotFoundError";
}

export function errorName(error: unknown): string | undefined {
  if (error !== null && typeof error === "object" && "name" in error) {
    const name = (error as { name: unknown }).name;
    if (typeof name === "string") return name;
  }
  return undefined;
}
