# CourtMatch (courtmatchApp)

React Native app for the CourtMatch / Tennisland platform — the member-facing mobile app (players/coaches). Talks to the same backend as [court-reservation-web](../court-reservation-web): [tennisland-api](../tennisland-api).

See [CLAUDE.md](CLAUDE.md) for the full architecture guide and [FILES.md](FILES.md) for a per-file index.

## Stack

- React Native (see `package.json` for the exact version), TypeScript
- Redux Toolkit for global state
- React Navigation (stack + bottom tabs)
- NativeWind / Tailwind for styling
- Stripe React Native SDK for payments
- Firebase (Analytics, Messaging/push)
- CodePush OTA updates via `@code-push-next/react-native-code-push`, served by **AppsOnAir** (see below)

## Prerequisites

Complete the React Native [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide first (Xcode + CocoaPods for iOS, Android Studio + SDK for Android).

```bash
npm install   # or yarn install
```

For native iOS dependency/config changes, always install pods via bundler (never a bare `pod install`):

```bash
bundle install
bundle exec pod install
```

## Running the app

Start Metro in one terminal:

```bash
yarn start
```

Then, in another terminal:

```bash
yarn android                   # react-native run-android
yarn ios                       # react-native run-ios
yarn ios15                     # run-ios on iPhone 15 Pro simulator

yarn build:ios:dev / build:ios:prod       # NODE_ENV-scoped run-ios
yarn build:android:dev / build:android:prod
```

## Building for release

**Android:**

```bash
yarn build              # cd android && ./gradlew assembleRelease -> .apk
yarn bundle             # cd android && ./gradlew bundleRelease  -> .aab (Play Store)
yarn android:apk        # react-native run-android --mode release
yarn android:aab        # react-native build-android --mode=release
```

**iOS:** build/archive from Xcode (`ios/CourtMatch.xcworkspace`), or `yarn ios` for a local release-config run.

## Test / Lint

```bash
yarn test              # Jest (__tests__/*.test.tsx)
yarn test -- path/to/file
yarn test -- -t "test name"
yarn lint               # eslint .
```

## OTA updates via AppsOnAir CodePush

JS-only changes (no native code/dependency changes) can ship as an over-the-air update instead of a full store release, via [AppsOnAir](https://www.appsonair.com/codepush)'s CodePush service. The app is wired up in `App.tsx` (`CodePush.sync()`, `InstallMode.IMMEDIATE` — an update applies and restarts the app as soon as it's downloaded, no staged rollout in this codebase). Deployment keys are baked into `ios/CourtMatch/Info.plist` (`CodePushDeploymentKey`/`CodePushServerURL`) and `android/app/src/main/res/values/strings.xml`.

**CLI setup** (one-time, per machine):

```bash
npm install -g @appsonair/codepush-cli
appsonair-codepush login       # opens a browser to authenticate with your AppsOnAir account
appsonair-codepush whoami      # confirm you're logged in
```

**Releasing an update:**

```bash
appsonair-codepush release-react <appName> ios --targetBinaryVersion <version> --description "<changelog>"
appsonair-codepush release-react <appName> android --targetBinaryVersion <version> --description "<changelog>"
```

Example (iOS):

```bash
appsonair-codepush release-react courtmatch-courtmatch-ios --targetBinaryVersion 0.10.18 --description "" --useHermes true
```

- `<appName>` — the app as registered in AppsOnAir (iOS is `courtmatch-courtmatch-ios`; find the Android equivalent with `appsonair-codepush app ls`).
- `--targetBinaryVersion` — must match the store binary version end users are running: `CFBundleShortVersionString` in `ios/CourtMatch/Info.plist` for iOS, `versionName` in `android/app/build.gradle` for Android. Only devices on a matching binary version receive the update.
- `--useHermes true` — this project uses Hermes; keep this flag set so the bundle is compiled correctly.
- Add `--mandatory` for a forced update, `--deploymentName <name>` to target a deployment other than the default `Production`.

Check release/adoption status with:

```bash
appsonair-codepush deployment ls <appName> -k
```

## Learn More

- [React Native docs](https://reactnative.dev/docs/getting-started)
- [AppsOnAir CodePush docs](https://documentation.appsonair.com/category/codepush)
