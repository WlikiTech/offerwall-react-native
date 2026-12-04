import { NativeEventEmitter, Platform, processColor } from 'react-native';
import type { EmitterSubscription } from 'react-native';
import { RewardrailError, normalizeCode, notLinkedError, toRewardrailError } from './errors';
import { EVENT_NAME, getNativeModule } from './native';
import type { NativeOptions, NativeRewardrailModule } from './native';
import type { NativeOfferwallEvent, OfferwallListener, OfferwallOptions, UserLink } from './types';

export type {
  OfferwallListener,
  OfferwallOptions,
  RewardrailErrorCode,
  RewardrailErrorLike,
  UserLink,
} from './types';
export { RewardrailError } from './errors';

/** This package's version. */
export const VERSION = '0.1.1';

let emitter: NativeEventEmitter | null = null;
let emitterFor: NativeRewardrailModule | null = null;
let active: EmitterSubscription | null = null;

function nativeOrThrow(): NativeRewardrailModule {
  const m = getNativeModule();
  if (!m) throw notLinkedError();
  return m;
}

function eventEmitter(m: NativeRewardrailModule): NativeEventEmitter {
  if (!emitter || emitterFor !== m) {
    // the module has addListener/removeListeners on both platforms, so passing it is safe everywhere
    emitter = new NativeEventEmitter(m as never);
    emitterFor = m;
  }
  return emitter;
}

function stopListening(): void {
  active?.remove();
  active = null;
}

/** Native callbacks run later, never inside the caller's stack (like the native SDKs). */
function later(fn: () => void): void {
  setTimeout(fn, 0);
}

function toNativeOptions(o: OfferwallOptions): NativeOptions {
  const out: NativeOptions = {};
  if (o.endpoint !== undefined) {
    if (typeof o.endpoint !== 'string') throw new RewardrailError('INVALID_CONFIG', 'endpoint must be a string.');
    out.endpoint = o.endpoint;
  }
  if (o.fullscreen !== undefined) out.fullscreen = Boolean(o.fullscreen);
  if (o.loaderBackgroundColor !== undefined) {
    const color = processColor(o.loaderBackgroundColor);
    if (typeof color !== 'number') {
      throw new RewardrailError('INVALID_CONFIG', `loaderBackgroundColor "${String(o.loaderBackgroundColor)}" is not a colour.`);
    }
    out.loaderBackgroundColor = color;
  }
  if (o.loaderLogo !== undefined) {
    if (typeof o.loaderLogo !== 'string' || o.loaderLogo.length === 0) {
      throw new RewardrailError('INVALID_CONFIG', 'loaderLogo must be a native image name, e.g. "logo".');
    }
    out.loaderLogo = o.loaderLogo;
  }
  if (o.advertisingIdConsent !== undefined) out.advertisingIdConsent = Boolean(o.advertisingIdConsent);
  return out;
}

function toTimestamp(value: unknown): number {
  const n = typeof value === 'string' && /^\d{1,12}$/.test(value.trim()) ? Number(value.trim()) : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0) {
    throw new RewardrailError('INVALID_USER_LINK', 'timestamp must be Unix time in seconds (a whole number).');
  }
  return n;
}

function dispatch(listener: OfferwallListener | undefined, event: NativeOfferwallEvent): void {
  switch (event.type) {
    case 'showed':
      listener?.onShowed?.();
      break;
    case 'offerStarted':
      if (typeof event.offerId === 'string' && event.offerId.length > 0) listener?.onOfferStarted?.(event.offerId);
      break;
    case 'closed':
      stopListening();
      listener?.onClosed?.();
      break;
    case 'failed':
      stopListening();
      listener?.onFailed?.(new RewardrailError(normalizeCode(event.code), String(event.message ?? '')));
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
export const Rewardrail = {
  VERSION,

  /** Call once, at app start. Safe to call again with new options. Rejects with INVALID_CONFIG on a bad key or endpoint. */
  async init(placementKey: string, options: OfferwallOptions = {}): Promise<void> {
    const m = nativeOrThrow();
    if (typeof placementKey !== 'string' || placementKey.trim().length === 0) {
      throw new RewardrailError('INVALID_CONFIG', 'The placement key is empty. Copy it from the Rewardrail panel.');
    }
    const native = toNativeOptions(options ?? {});
    try {
      await m.initialize(placementKey.trim(), native);
    } catch (e) {
      throw toRewardrailError(e);
    }
  },

  /** True after a successful `init`. */
  async isInitialized(): Promise<boolean> {
    const m = getNativeModule();
    if (!m) return false;
    return Boolean(await m.isInitialized());
  },

  /**
   * The user, signed by your server. Set it again, with a fresh signature, before each `showOfferwall`.
   * Rejects with INVALID_USER_LINK when the user id or signature is malformed.
   */
  async setUser(link: UserLink): Promise<void> {
    const m = nativeOrThrow();
    if (!link || typeof link !== 'object') {
      throw new RewardrailError('INVALID_USER_LINK', 'setUser needs { userId, timestamp, signature } from your server.');
    }
    if (typeof link.userId !== 'string' || typeof link.signature !== 'string') {
      throw new RewardrailError('INVALID_USER_LINK', 'userId and signature must be strings.');
    }
    const timestamp = toTimestamp(link.timestamp);
    try {
      await m.setUser(link.userId, timestamp, link.signature);
    } catch (e) {
      throw toRewardrailError(e);
    }
  },

  /**
   * Opens the offerwall over the current screen. Problems come back in `listener.onFailed`, never as exceptions.
   * Only the listener of the latest call receives events.
   */
  showOfferwall(listener?: OfferwallListener): void {
    const m = getNativeModule();
    if (!m) {
      later(() => listener?.onFailed?.(notLinkedError()));
      return;
    }
    stopListening();
    const subscription = eventEmitter(m).addListener(EVENT_NAME, (event: NativeOfferwallEvent) => {
      if (active !== subscription) return;
      dispatch(listener, event);
    });
    active = subscription;
    m.showOfferwall();
  },

  /**
   * Android only: the user changed their ads choice on your consent screen. Kept until the next `init` if called
   * before it. No effect on iOS.
   */
  setAdvertisingIdConsent(granted: boolean): void {
    if (Platform.OS !== 'android') return;
    const m = nativeOrThrow();
    m.setAdvertisingIdConsent?.(Boolean(granted));
  },

  /**
   * iOS only: the IDFA, only after the user tapped "Allow" on your App Tracking Transparency prompt. Pass null when
   * they take it back. Rejects with INVALID_ARGUMENT if it is not a UUID. No effect on Android (it reads the
   * Advertising ID itself, after `setAdvertisingIdConsent(true)`).
   */
  async setAdvertisingId(idfa: string | null): Promise<void> {
    if (Platform.OS !== 'ios') return;
    const m = nativeOrThrow();
    if (idfa !== null && typeof idfa !== 'string') {
      throw new RewardrailError('INVALID_ARGUMENT', 'setAdvertisingId takes the IDFA as a string, or null.');
    }
    try {
      await m.setAdvertisingId?.(idfa);
    } catch (e) {
      throw toRewardrailError(e);
    }
  },

  /** The native SDK's version (com.rewardrail:offerwall or RewardrailOfferwall), or null if not linked. */
  nativeSdkVersion(): string | null {
    const m = getNativeModule();
    if (!m) return null;
    const constants = typeof m.getConstants === 'function' ? m.getConstants() : undefined;
    return constants?.sdkVersion ?? m.sdkVersion ?? null;
  },
};

export default Rewardrail;
