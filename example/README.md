# Example app

A minimal React Native 0.76 app that opens the offerwall with the module from the parent folder and the native SDKs
from this repository.

## Native folders, once

The `android/` and `ios/` folders are generated, not kept here:

```sh
cd sdk/react-native/example
npx @react-native-community/cli@15.0.1 init RewardrailExample --version 0.76.9 --skip-install --skip-git-init --directory /tmp/rr-example
cp -R /tmp/rr-example/android /tmp/rr-example/ios .
```

Then point them at the SDKs in this repository instead of Maven Central and the public iOS repository:

- **Android:** add `rewardrail.localRepo=../../../android/offerwall/build/repo` to `android/gradle.properties`, and
  publish the Android SDK there: `cd sdk/android && ./gradlew :offerwall:publishReleasePublicationToLocalRepository`.
- **iOS:** in `ios/Podfile`, inside the app target, add `pod 'RewardrailOfferwall', :path => '../../../ios'` and set
  `platform :ios, '14.0'`. Then `cd ios && pod install`.

## Run

```sh
cd sdk/react-native && npm install          # also installs the example (npm workspace)
cd example
REWARDRAIL_SECRET=… node scripts/sign-link.js pk_your_placement_key demo-user-1 http://10.0.2.2:8200
npm run android                              # or: npm run ios (use http://127.0.0.1:8200 for a local server)
```

`scripts/sign-link.js` signs the user the way your server must and writes `rewardrail.link.json` (never committed).
The secret stays in your shell, never in the app. A link is good for 15 minutes: run the script again, then reload.

For a local server set `TRACKING_LOCAL_COUNTRY=IN` in the Laravel `.env` (local only), otherwise India-only offers are
hidden.
