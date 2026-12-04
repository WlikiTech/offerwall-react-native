# Changelog

## 0.1.2

- Install from git: `npm install github:WlikiTech/offerwall-react-native#0.1.2`.
- Android: native SDK `com.rewardrail:offerwall:0.1.1`, which checks the device with Google Play Integrity under
  Rewardrail's Google Cloud project. No change to the API.

## 0.1.1

- Install from git: `npm install github:WlikiTech/offerwall-react-native#0.1.1`. The built JavaScript (`lib/`) is in
  the repository, so the install compiles nothing.
- Android: the native SDK `com.rewardrail:offerwall:0.1.0` comes from Rewardrail's Maven repository
  (`https://offer.trackopia.in/maven`), added by the module. No change to the API.

## 0.1.0

First release.

- `Rewardrail.init(placementKey, options)` with fullscreen, loader background colour, loader logo, test endpoint and
  (Android) Advertising ID consent.
- `Rewardrail.setUser({ userId, timestamp, signature })` for a user link signed by your server.
- `Rewardrail.showOfferwall({ onShowed, onOfferStarted, onClosed, onFailed })`.
- `Rewardrail.setAdvertisingIdConsent` (Android) and `Rewardrail.setAdvertisingId` (iOS).
- `RewardrailError` with the same codes on Android and iOS.
- Built on the Rewardrail Android SDK `com.rewardrail:offerwall:0.1.0` and iOS SDK `RewardrailOfferwall` 0.1.0.
