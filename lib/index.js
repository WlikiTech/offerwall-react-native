"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Rewardrail = exports.VERSION = exports.RewardrailError = void 0;
const react_native_1 = require("react-native");
const errors_1 = require("./errors");
const native_1 = require("./native");
var errors_2 = require("./errors");
Object.defineProperty(exports, "RewardrailError", { enumerable: true, get: function () { return errors_2.RewardrailError; } });
/** This package's version. */
exports.VERSION = '0.1.1';
let emitter = null;
let emitterFor = null;
let active = null;
function nativeOrThrow() {
    const m = (0, native_1.getNativeModule)();
    if (!m)
        throw (0, errors_1.notLinkedError)();
    return m;
}
function eventEmitter(m) {
    if (!emitter || emitterFor !== m) {
        // the module has addListener/removeListeners on both platforms, so passing it is safe everywhere
        emitter = new react_native_1.NativeEventEmitter(m);
        emitterFor = m;
    }
    return emitter;
}
function stopListening() {
    active === null || active === void 0 ? void 0 : active.remove();
    active = null;
}
/** Native callbacks run later, never inside the caller's stack (like the native SDKs). */
function later(fn) {
    setTimeout(fn, 0);
}
function toNativeOptions(o) {
    const out = {};
    if (o.endpoint !== undefined) {
        if (typeof o.endpoint !== 'string')
            throw new errors_1.RewardrailError('INVALID_CONFIG', 'endpoint must be a string.');
        out.endpoint = o.endpoint;
    }
    if (o.fullscreen !== undefined)
        out.fullscreen = Boolean(o.fullscreen);
    if (o.loaderBackgroundColor !== undefined) {
        const color = (0, react_native_1.processColor)(o.loaderBackgroundColor);
        if (typeof color !== 'number') {
            throw new errors_1.RewardrailError('INVALID_CONFIG', `loaderBackgroundColor "${String(o.loaderBackgroundColor)}" is not a colour.`);
        }
        out.loaderBackgroundColor = color;
    }
    if (o.loaderLogo !== undefined) {
        if (typeof o.loaderLogo !== 'string' || o.loaderLogo.length === 0) {
            throw new errors_1.RewardrailError('INVALID_CONFIG', 'loaderLogo must be a native image name, e.g. "logo".');
        }
        out.loaderLogo = o.loaderLogo;
    }
    if (o.advertisingIdConsent !== undefined)
        out.advertisingIdConsent = Boolean(o.advertisingIdConsent);
    return out;
}
function toTimestamp(value) {
    const n = typeof value === 'string' && /^\d{1,12}$/.test(value.trim()) ? Number(value.trim()) : value;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0) {
        throw new errors_1.RewardrailError('INVALID_USER_LINK', 'timestamp must be Unix time in seconds (a whole number).');
    }
    return n;
}
function dispatch(listener, event) {
    var _a, _b, _c, _d, _e;
    switch (event.type) {
        case 'showed':
            (_a = listener === null || listener === void 0 ? void 0 : listener.onShowed) === null || _a === void 0 ? void 0 : _a.call(listener);
            break;
        case 'offerStarted':
            if (typeof event.offerId === 'string' && event.offerId.length > 0)
                (_b = listener === null || listener === void 0 ? void 0 : listener.onOfferStarted) === null || _b === void 0 ? void 0 : _b.call(listener, event.offerId);
            break;
        case 'closed':
            stopListening();
            (_c = listener === null || listener === void 0 ? void 0 : listener.onClosed) === null || _c === void 0 ? void 0 : _c.call(listener);
            break;
        case 'failed':
            stopListening();
            (_d = listener === null || listener === void 0 ? void 0 : listener.onFailed) === null || _d === void 0 ? void 0 : _d.call(listener, new errors_1.RewardrailError((0, errors_1.normalizeCode)(event.code), String((_e = event.message) !== null && _e !== void 0 ? _e : '')));
            break;
    }
}
/**
 * Rewardrail Offerwall for React Native.
 *
 * ```ts
 * await Rewardrail.init('pk_…');                       // once, at app start
 * const link = await myApi.rewardrailLink();           // { userId, timestamp, signature } from YOUR server
 * await Rewardrail.setUser(link);
 * Rewardrail.showOfferwall({ onClosed: refreshCoinsFromServer });
 * ```
 * Rewards reach your server through the app's reward callback (set in the Rewardrail panel), never through the app.
 */
exports.Rewardrail = {
    VERSION: exports.VERSION,
    /** Call once, at app start. Safe to call again with new options. Rejects with INVALID_CONFIG on a bad key or endpoint. */
    async init(placementKey, options = {}) {
        const m = nativeOrThrow();
        if (typeof placementKey !== 'string' || placementKey.trim().length === 0) {
            throw new errors_1.RewardrailError('INVALID_CONFIG', 'The placement key is empty. Copy it from the Rewardrail panel.');
        }
        const native = toNativeOptions(options !== null && options !== void 0 ? options : {});
        try {
            await m.initialize(placementKey.trim(), native);
        }
        catch (e) {
            throw (0, errors_1.toRewardrailError)(e);
        }
    },
    /** True after a successful `init`. */
    async isInitialized() {
        const m = (0, native_1.getNativeModule)();
        if (!m)
            return false;
        return Boolean(await m.isInitialized());
    },
    /**
     * The user, signed by your server. Set it again, with a fresh signature, before each `showOfferwall`.
     * Rejects with INVALID_USER_LINK when the user id or signature is malformed.
     */
    async setUser(link) {
        const m = nativeOrThrow();
        if (!link || typeof link !== 'object') {
            throw new errors_1.RewardrailError('INVALID_USER_LINK', 'setUser needs { userId, timestamp, signature } from your server.');
        }
        if (typeof link.userId !== 'string' || typeof link.signature !== 'string') {
            throw new errors_1.RewardrailError('INVALID_USER_LINK', 'userId and signature must be strings.');
        }
        const timestamp = toTimestamp(link.timestamp);
        try {
            await m.setUser(link.userId, timestamp, link.signature);
        }
        catch (e) {
            throw (0, errors_1.toRewardrailError)(e);
        }
    },
    /**
     * Opens the offerwall over the current screen. Problems come back in `listener.onFailed`, never as exceptions.
     * Only the listener of the latest call receives events.
     */
    showOfferwall(listener) {
        const m = (0, native_1.getNativeModule)();
        if (!m) {
            later(() => { var _a; return (_a = listener === null || listener === void 0 ? void 0 : listener.onFailed) === null || _a === void 0 ? void 0 : _a.call(listener, (0, errors_1.notLinkedError)()); });
            return;
        }
        stopListening();
        const subscription = eventEmitter(m).addListener(native_1.EVENT_NAME, (event) => {
            if (active !== subscription)
                return;
            dispatch(listener, event);
        });
        active = subscription;
        m.showOfferwall();
    },
    /**
     * Android only: the user changed their ads choice on your consent screen. Kept until the next `init` if called
     * before it. No effect on iOS.
     */
    setAdvertisingIdConsent(granted) {
        var _a;
        if (react_native_1.Platform.OS !== 'android')
            return;
        const m = nativeOrThrow();
        (_a = m.setAdvertisingIdConsent) === null || _a === void 0 ? void 0 : _a.call(m, Boolean(granted));
    },
    /**
     * iOS only: the IDFA, only after the user tapped "Allow" on your App Tracking Transparency prompt. Pass null when
     * they take it back. Rejects with INVALID_ARGUMENT if it is not a UUID. No effect on Android (it reads the
     * Advertising ID itself, after `setAdvertisingIdConsent(true)`).
     */
    async setAdvertisingId(idfa) {
        var _a;
        if (react_native_1.Platform.OS !== 'ios')
            return;
        const m = nativeOrThrow();
        if (idfa !== null && typeof idfa !== 'string') {
            throw new errors_1.RewardrailError('INVALID_ARGUMENT', 'setAdvertisingId takes the IDFA as a string, or null.');
        }
        try {
            await ((_a = m.setAdvertisingId) === null || _a === void 0 ? void 0 : _a.call(m, idfa));
        }
        catch (e) {
            throw (0, errors_1.toRewardrailError)(e);
        }
    },
    /** The native SDK's version (com.rewardrail:offerwall or RewardrailOfferwall), or null if not linked. */
    nativeSdkVersion() {
        var _a, _b;
        const m = (0, native_1.getNativeModule)();
        if (!m)
            return null;
        const constants = typeof m.getConstants === 'function' ? m.getConstants() : undefined;
        return (_b = (_a = constants === null || constants === void 0 ? void 0 : constants.sdkVersion) !== null && _a !== void 0 ? _a : m.sdkVersion) !== null && _b !== void 0 ? _b : null;
    },
};
exports.default = exports.Rewardrail;
