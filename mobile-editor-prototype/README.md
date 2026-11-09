# Mobile editor prototype

A minimal Expo app for trying Lexical inside an Expo DOM component on iOS or Android. Text is kept in memory and is lost when the app reloads.

```sh
cd mobile-editor-prototype
bun install
bun start
```

The iOS selection menu uses a local patch to `react-native-webview` that adds formatting actions to the system menu. Expo Go does not contain this patch: build a development client to try it on an iPhone. With a compatible Xcode, CocoaPods, and iOS signing configured, run:

```sh
bunx expo run:ios --device
bunx expo start --dev-client
```

Choose the device when prompted. Rebuild the development client after changing the WebView patch or other native dependencies. Your phone and development computer need to be able to connect to the Expo development server. Use `bun run web` for a browser preview; the browser does not test the mobile WebView or keyboard.

Tailwind classes work on native React Native components through Uniwind and in the DOM editor through `editor.css`. Run `bun run lint` to check the playground.
