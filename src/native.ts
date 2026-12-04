import { NativeModules } from 'react-native';

/** The native module's name: RNRewardrailOfferwallModule.kt and RNRewardrailOfferwall.swift / .m. */
export const MODULE_NAME = 'RNRewardrailOfferwall';

/** The one event name both native modules send; the payload's `type` says which callback it is. */
export const EVENT_NAME = 'RewardrailOfferwallEvent';

/** Options as they cross to native: the colour is already a processed number. */
export interface NativeOptions {
  endpoint?: string;
  fullscreen?: boolean;
  loaderBackgroundColor?: number;
  loaderLogo?: string;
  advertisingIdConsent?: boolean;
}

/**
 * The native side, a classic (bridge) module on both platforms. It also runs under the New Architecture through
 * React Native's interop layer, where NativeModules resolves it like any other module.
 */
export interface NativeRewardrailModule {
  initialize(placementKey: string, options: NativeOptions): Promise<void>;
  isInitialized(): Promise<boolean>;
  setUser(userId: string, timestamp: number, signature: string): Promise<void>;
  showOfferwall(): void;
  /** Android only. */
  setAdvertisingIdConsent?(granted: boolean): void;
  /** iOS only. */
  setAdvertisingId?(idfa: string | null): Promise<void>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
  getConstants?(): { sdkVersion?: string };
  sdkVersion?: string;
}

export function getNativeModule(): NativeRewardrailModule | null {
  const m = (NativeModules as Record<string, unknown>)[MODULE_NAME];
  return m ? (m as NativeRewardrailModule) : null;
}
