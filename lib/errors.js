"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notLinkedError = exports.RewardrailError = void 0;
exports.normalizeCode = normalizeCode;
exports.toRewardrailError = toRewardrailError;
const CODES = new Set([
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
class RewardrailError extends Error {
    constructor(code, message) {
        super(message);
        this.name = 'RewardrailError';
        this.code = code;
        Object.setPrototypeOf(this, RewardrailError.prototype);
    }
    toString() {
        return `RewardrailError(${this.code}: ${this.message})`;
    }
}
exports.RewardrailError = RewardrailError;
/** "notInitialized" (iOS) or "NOT_INITIALIZED" (Android) → "NOT_INITIALIZED"; anything else → "UNKNOWN". */
function normalizeCode(code) {
    if (typeof code !== 'string' || code.length === 0)
        return 'UNKNOWN';
    const upper = code.includes('_') || code === code.toUpperCase()
        ? code.toUpperCase()
        : code.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
    return CODES.has(upper) ? upper : 'UNKNOWN';
}
/** A native promise rejection (or anything thrown) as a RewardrailError. */
function toRewardrailError(e) {
    if (e instanceof RewardrailError)
        return e;
    if (e && typeof e === 'object') {
        const { code, message } = e;
        return new RewardrailError(normalizeCode(code), typeof message === 'string' ? message : String(e));
    }
    return new RewardrailError('UNKNOWN', String(e));
}
const notLinkedError = () => new RewardrailError('NOT_LINKED', "The Rewardrail native module is not in this build. Rebuild the app after installing the package " +
    '(cd ios && pod install; Android: a new Gradle build). Expo Go cannot load it: use a development build.');
exports.notLinkedError = notLinkedError;
