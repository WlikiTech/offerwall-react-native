import type { OfferwallListener, OfferwallOptions, UserLink } from './types';
export type { OfferwallListener, OfferwallOptions, RewardrailErrorCode, RewardrailErrorLike, UserLink, } from './types';
export { RewardrailError } from './errors';
/** This package's version. */
export declare const VERSION = "0.1.2";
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
export declare const Rewardrail: {
    VERSION: string;
    /** Call once, at app start. Safe to call again with new options. Rejects with INVALID_CONFIG on a bad key or endpoint. */
    init(placementKey: string, options?: OfferwallOptions): Promise<void>;
    /** True after a successful `init`. */
    isInitialized(): Promise<boolean>;
    /**
     * The user, signed by your server. Set it again, with a fresh signature, before each `showOfferwall`.
     * Rejects with INVALID_USER_LINK when the user id or signature is malformed.
     */
    setUser(link: UserLink): Promise<void>;
    /**
     * Opens the offerwall over the current screen. Problems come back in `listener.onFailed`, never as exceptions.
     * Only the listener of the latest call receives events.
     */
    showOfferwall(listener?: OfferwallListener): void;
    /**
     * Android only: the user changed their ads choice on your consent screen. Kept until the next `init` if called
     * before it. No effect on iOS.
     */
    setAdvertisingIdConsent(granted: boolean): void;
    /**
     * iOS only: the IDFA, only after the user tapped "Allow" on your App Tracking Transparency prompt. Pass null when
     * they take it back. Rejects with INVALID_ARGUMENT if it is not a UUID. No effect on Android (it reads the
     * Advertising ID itself, after `setAdvertisingIdConsent(true)`).
     */
    setAdvertisingId(idfa: string | null): Promise<void>;
    /** The native SDK's version (com.rewardrail:offerwall or RewardrailOfferwall), or null if not linked. */
    nativeSdkVersion(): string | null;
};
export default Rewardrail;
