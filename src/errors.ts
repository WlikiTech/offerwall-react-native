import type { RewardrailErrorCode, RewardrailErrorLike } from './types';

const CODES: ReadonlySet<string> = new Set<RewardrailErrorCode>([
  'NOT_LINKED',
  'NOT_INITIALIZED',
  'INVALID_CONFIG',
  'NO_USER',
  'INVALID_USER_LINK',
  'BAD_SIGNATURE',
  'NOT_LIVE',
  'NETWORK',
  'RATE_LIMITED',
  'SERVER',
  'WEBVIEW_UNAVAILABLE',
  'NO_SCREEN',
  'INVALID_ARGUMENT',
  'UNKNOWN',
]);

/** An Error with a `code`: what rejected promises carry and what `onFailed` receives. */
export class RewardrailError extends Error implements RewardrailErrorLike {
  readonly code: RewardrailErrorCode;

  constructor(code: RewardrailErrorCode, message: string) {
    super(message);
    this.name = 'RewardrailError';
    this.code = code;
    Object.setPrototypeOf(this, RewardrailError.prototype);
  }

  toString(): string {
    return `RewardrailError(${this.code}: ${this.message})`;
  }
}

/** "notInitialized" (iOS) or "NOT_INITIALIZED" (Android) → "NOT_INITIALIZED"; anything else → "UNKNOWN". */
export function normalizeCode(code: unknown): RewardrailErrorCode {
  if (typeof code !== 'string' || code.length === 0) return 'UNKNOWN';
  const upper = code.includes('_') || code === code.toUpperCase()
    ? code.toUpperCase()
    : code.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
  return CODES.has(upper) ? (upper as RewardrailErrorCode) : 'UNKNOWN';
}

/** A native promise rejection (or anything thrown) as a RewardrailError. */
export function toRewardrailError(e: unknown): RewardrailError {
  if (e instanceof RewardrailError) return e;
  if (e && typeof e === 'object') {
    const { code, message } = e as { code?: unknown; message?: unknown };
    return new RewardrailError(normalizeCode(code), typeof message === 'string' ? message : String(e));
  }
  return new RewardrailError('UNKNOWN', String(e));
}

export const notLinkedError = (): RewardrailError =>
  new RewardrailError(
    'NOT_LINKED',
    "The Rewardrail native module is not in this build. Rebuild the app after installing the package " +
      '(cd ios && pod install; Android: a new Gradle build). Expo Go cannot load it: use a development build.',
  );
