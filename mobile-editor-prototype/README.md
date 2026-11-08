# Mobile editor prototype

A minimal Expo app for trying Lexical inside an Expo DOM component on iOS or Android. Text is kept in memory and is lost when the app reloads.

```sh
cd mobile-editor-prototype
bun install
bun start
```

Scan the QR code with Expo Go, or press `i` for an installed iOS simulator or `a` for an Android emulator. Your phone and development computer need to be able to connect to the Expo development server. Use `bun run web` for a browser preview; the browser does not test the mobile WebView or keyboard.

Tailwind classes work on native React Native components through Uniwind and in the DOM editor through `editor.css`. Run `bun run lint` to check the playground.
