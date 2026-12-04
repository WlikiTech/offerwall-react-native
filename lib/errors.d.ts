import type { RewardrailErrorCode, RewardrailErrorLike } from './types';
/** An Error with a `code`: what rejected promises carry and what `onFailed` receives. */
export declare class RewardrailError extends Error implements RewardrailErrorLike {
    readonly code: RewardrailErrorCode;
    constructor(code: RewardrailErrorCode, message: string);
    toString(): string;
}
/** "notInitialized" (iOS) or "NOT_INITIALIZED" (Android) → "NOT_INITIALIZED"; anything else → "UNKNOWN". */
export declare function normalizeCode(code: unknown): RewardrailErrorCode;
/** A native promise rejection (or anything thrown) as a RewardrailError. */
export declare function toRewardrailError(e: unknown): RewardrailError;
export declare const notLinkedError: () => RewardrailError;
