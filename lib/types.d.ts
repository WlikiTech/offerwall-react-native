/** How the offerwall opens in this app. Every field is optional. */
export interface OfferwallOptions {
    /**
     * Rewardrail's server. Leave it unset; set it only for a test server, e.g. "http://10.0.2.2:8200" (Android
     * emulator) or "http://127.0.0.1:8200" (iOS simulator). Anything other than a local address must use https.
     */
    endpoint?: string;
    /** Hide the status bar (and on Android the navigation bar) while the offerwall is open. Default: false. */
    fullscreen?: boolean;
    /** The colour behind the loading spinner (your brand colour). Any React Native colour: "#101828", "rgb(16,24,40)"… */
    loaderBackgroundColor?: string;
    /**
     * Your logo above the loading spinner, by native resource name: an Android drawable (`res/drawable/logo.png` →
     * "logo") and an iOS image in the app's asset catalog (`UIImage(named: "logo")`). A name that is not found is
     * ignored.
     */
    loaderLogo?: string;
    /**
     * Android only. True only after the user agreed to personalised ads on your consent screen: the Advertising ID
     * may then be sent (and only if the app includes play-services-ads-identifier). Change it later with
     * `Rewardrail.setAdvertisingIdConsent`. Ignored on iOS (use `Rewardrail.setAdvertisingId`).
     */
    advertisingIdConsent?: boolean;
}
/**
 * Who is opening the offerwall, signed by YOUR server (the app secret must never be inside the app):
 *
 *     signature = HMAC-SHA256( placementKey + "|" + userId + "|" + timestamp , appSecret )   → lowercase hex
 *
 * A signature is good for 15 minutes: fetch a fresh one from your server before each `showOfferwall`.
 */
export interface UserLink {
    /** Your id for the user, 1–120 characters (the same id comes back in the reward callback as {user_id}). */
    userId: string;
    /** Unix time in seconds when your server signed it. A string of digits is accepted too. */
    timestamp: number | string;
    /** 64 hex characters (HMAC-SHA256). */
    signature: string;
}
/** What happens on the offerwall. Every callback is optional and runs on the JS thread. */
export interface OfferwallListener {
    /** The offers are on screen. */
    onShowed?: () => void;
    /** The user started an offer; the advertiser's app, the store or the browser opens next. */
    onOfferStarted?: (offerId: string) => void;
    /** The user closed the offerwall. Refresh the user's balance from your server here. */
    onClosed?: () => void;
    /** The offerwall could not open. `error.message` says why, in words you can log. */
    onFailed?: (error: RewardrailErrorLike) => void;
}
/**
 * Why something did not work.
 *
 * From the native SDKs: NOT_INITIALIZED, INVALID_CONFIG, NO_USER, INVALID_USER_LINK, BAD_SIGNATURE, NOT_LIVE,
 * NETWORK, RATE_LIMITED, SERVER, WEBVIEW_UNAVAILABLE (Android).
 * From this module: NOT_LINKED (the native part is missing from the build), NO_SCREEN (no screen in the
 * foreground to open the offerwall over), INVALID_ARGUMENT, UNKNOWN.
 */
export type RewardrailErrorCode = 'NOT_LINKED' | 'NOT_INITIALIZED' | 'INVALID_CONFIG' | 'NO_USER' | 'INVALID_USER_LINK' | 'BAD_SIGNATURE' | 'NOT_LIVE' | 'NETWORK' | 'RATE_LIMITED' | 'SERVER' | 'WEBVIEW_UNAVAILABLE' | 'NO_SCREEN' | 'INVALID_ARGUMENT' | 'UNKNOWN';
export interface RewardrailErrorLike {
    code: RewardrailErrorCode;
    message: string;
}
/** The event the native modules send, one name for every kind (internal). */
export type NativeOfferwallEvent = {
    type: 'showed';
} | {
    type: 'offerStarted';
    offerId: string;
} | {
    type: 'closed';
} | {
    type: 'failed';
    code: string;
    message: string;
};
