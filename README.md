# Rewardrail Offerwall — React Native module

Opens the Rewardrail offerwall in your React Native app on Android and iOS. A thin layer over the native Rewardrail
SDKs (Android `com.rewardrail:offerwall`, iOS `RewardrailOfferwall`), which do the work. React Native 0.73 or later
(old or new architecture), Android 6.0 (API 23) or later, iOS 14 or later. Expo: a development build (`expo prebuild`),
not Expo Go.

Full documentation: https://offer.trackopia.in/docs/react-native

## 1. Add it

```sh
npm install github:WlikiTech/offerwall-react-native#0.1.1
# yarn add github:WlikiTech/offerwall-react-native#0.1.1
```

The package is installed as `@rewardrail/react-native-offerwall` (it is not on the npm registry; the built JavaScript
is in the repository, so nothing is compiled on install).

**Android.** Nothing else: the module is autolinked and brings the native SDK from Rewardrail's Maven repository
(`https://offer.trackopia.in/maven`). Your app's `minSdkVersion` must be 23 or higher (React Native's default is 24).

**iOS.** The native SDK is not on CocoaPods trunk, so tell CocoaPods where it is. In `ios/Podfile`, inside your app's
target:

```ruby
pod 'RewardrailOfferwall', :git => 'https://github.com/WlikiTech/offerwall-ios.git', :tag => '0.1.0'
```

Then `cd ios && pod install`. The minimum iOS version must be 14.0 (`platform :ios, '14.0'`, or React Native's
`min_ios_version_supported` when it is 14 or higher).

## 2. Start it once

```ts
import Rewardrail from '@rewardrail/react-native-offerwall';

await Rewardrail.init('pk_…', {          // Apps & pages › your app › Keys
  loaderBackgroundColor: '#101828',     // optional: any React Native colour
  loaderLogo: 'logo',                   // optional: Android res/drawable/logo.png, iOS asset catalog "logo"
  fullscreen: false,                    // optional
});
```

If you registered the Android and iOS apps separately in the panel, pass each platform's own key
(`Platform.OS === 'ios' ? 'pk_ios…' : 'pk_android…'`). `init` rejects with a `RewardrailError` (`INVALID_CONFIG`) when
the key is empty or the endpoint is not https.

## 3. Open the offerwall

Your server signs the user (the app secret must never be inside the app):

```
signature = HMAC-SHA256( placementKey + "|" + userId + "|" + timestamp , appSecret )   // lowercase hex
```

A signature is good for 15 minutes, so ask your server for a fresh one when the user taps "Earn coins":

```ts
async function openOfferwall() {
  const link = await myApi.rewardrailLink();   // { userId, timestamp, signature } from your server
  try {
    await Rewardrail.setUser(link);
  } catch (e) {
    console.warn(String(e));                   // INVALID_USER_LINK: bad user id or signature format
    return;
  }
  Rewardrail.showOfferwall({
    onShowed: () => {},
    onOfferStarted: (offerId) => {},
    onClosed: () => refreshCoinsFromServer(),
    onFailed: (error) => console.warn(error.code, error.message),
  });
}
```

Every callback is optional and runs on the JS thread. Problems while opening come back in `onFailed`, never as
exceptions. Only the listener of the latest `showOfferwall` receives events. `error.code`:

| Code | Meaning |
| --- | --- |
| `NOT_LINKED` | The native part is not in the build: rebuild the app (`pod install`, a new Gradle build). Expo Go cannot load it. |
| `NOT_INITIALIZED` | `Rewardrail.init` was not called. |
| `INVALID_CONFIG` | Empty placement key, or an endpoint that is not https. |
| `NO_USER` | `Rewardrail.setUser` was not called. |
| `INVALID_USER_LINK` | User id empty or over 120 characters, signature not 64 hex characters, or a timestamp that is not Unix seconds. |
| `BAD_SIGNATURE` | The link is not signed with this app's secret, or is older than 15 minutes. |
| `NOT_LIVE` | The app is not live on Rewardrail yet (or was paused). |
| `NETWORK` | No internet, or Rewardrail could not be reached. |
| `RATE_LIMITED` | Too many opens in a short time. |
| `SERVER` | Rewardrail answered with an error. |
| `WEBVIEW_UNAVAILABLE` | Android only: the device has no working WebView. |
| `NO_SCREEN` | No screen in the foreground to open the offerwall over. |
| `INVALID_ARGUMENT` | `setAdvertisingId` got something that is not a UUID. |
| `UNKNOWN` | A code this module version does not know. |

Android and iOS report the same codes.

## 4. Rewards

Rewards go **to your server**, by the reward callback you set in the panel (Apps & pages › your app › Callback). Add
coins there, never in the app. Refresh the user's balance in `onClosed`.

## Advertising ID (optional)

Sending the advertising ID gives better fraud checks and higher payouts on some offers. Rewardrail's server keeps only
a hash of it.

**Android.** The SDK never adds the `AD_ID` permission. Add `com.google.android.gms:play-services-ads-identifier` to
`android/app/build.gradle`, and after the user agrees on your consent screen pass `{ advertisingIdConsent: true }` to
`init`, or call `Rewardrail.setAdvertisingIdConsent(true)`.

**iOS.** The SDK never reads the IDFA and does not link AdSupport. Show the App Tracking Transparency prompt (with a
module of your choice), and when the user taps Allow pass the IDFA:

```ts
await Rewardrail.setAdvertisingId(idfa);   // a UUID string; null when the user takes it back
```

Each call does nothing on the other platform, so no platform check is needed.

## App Attest (iOS, recommended)

In Xcode: your app target › Signing & Capabilities › **+ Capability › App Attest**. Each install then proves to
Rewardrail, through Apple, that it is your real app on a real iPhone. Without it the offerwall still works and the
check shows "not checked" (no penalty). Your panel's bundle id must match the app.

## What the SDK sends

This module collects nothing itself: it passes calls to the native SDKs. Their lists, with the answers for the Play
Store Data safety form and the App Store privacy details, are on the Android and iOS pages of the documentation.
Never: IMEI, serial number, MAC address, phone number, Android ID, IDFV, accounts, contacts, location or the list of
installed apps. Checks never block a user: they only mark clicks for review.

## Working on the module

```
cd sdk/react-native
npm install
npm run typecheck
npm test                 # JS layer with the native module mocked
npm run build            # lib/ (JavaScript and type declarations)
```

The example app (`example/`) builds against the native SDKs in this repository; see `example/README.md`.

Before a release: bump the version in `package.json` and `VERSION` (`src/index.ts`); keep the native SDK versions in
step (`android/build.gradle`, the podspec); update `CHANGELOG.md`.
