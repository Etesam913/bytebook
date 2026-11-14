This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## iOS development loop with Device Hub

1. Use the iOS development build on a paired iPhone or simulator. See [Run on an iPhone](README.md#run-on-an-iphone) for setup and signing. From this directory, reuse the running Metro server or start it with `bunx expo start --dev-client`, then open the prototype and connect to Metro.
2. For JavaScript and CSS changes, use Fast Refresh. For native dependency, config, or patch changes, rebuild and reinstall from the generated Xcode workspace. JavaScript can refresh while the phone still runs an older native binary, so verify a fresh install before diagnosing a missing native control. Notes are stored in SQLite and survive a reload, but text typed since the note was opened is only saved when leaving the note, and reinstalling the app resets the sample library. Check for draft text before restarting the app.
3. Open **Device Hub** with Computer Use, select the intended device, and inspect the mirrored app. On macOS, if multiple Xcode installations make the Device Hub bundle ID ambiguous, select it by full app path, for example `/Applications/Xcode.app/Contents/Applications/DeviceHub.app`. The accessibility tree can show the Device Hub controls without exposing the editor inside the mirror. Use screenshots and coordinate taps for the mirrored editor in that case.
4. Exercise the changed interaction on the device. For keyboard work, focus the note body, check the accessory bar and its actions, and inspect both the dismissal transition and the settled editor. For touch targets, tap just outside the visible control and verify the expected state change. If the caret appears without an on-screen keyboard, check **Device → Keyboard → Simulate Hardware Keyboard** and use **Toggle Software Keyboard** while the editor is focused.

Report what you verified on the device separately from what lint, type checks, or a successful build establish.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
