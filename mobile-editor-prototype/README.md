# Mobile editor prototype

A minimal Expo app for trying Lexical inside an Expo DOM component. The app opens to All Notes, with sample notes and folders. Notes, folders, and edits are stored in an on-device SQLite database (`expo-sqlite`) and survive reloads and relaunches. Delete the app to restore the sample library.

## Run on an iPhone

The iOS selection menu and keyboard accessory bar use a local patch to `react-native-webview`. Expo Go does not include that patch, so use the development build described below.

### First-time setup

You need Bun, Xcode with support for your iPhone's iOS version, CocoaPods, and an Apple Account signed in to Xcode. A free Personal Team works for local development.

1. Install dependencies and generate the native iOS project:

   ```sh
   cd mobile-editor-prototype
   bun install
   bunx expo prebuild --platform ios
   ```

2. Connect and unlock your iPhone, and accept any trust or pairing prompts. Enable **Settings → Privacy & Security → Developer Mode** on the phone, restarting and confirming when prompted.
3. Open the generated workspace:

   ```sh
   open ios/mobileeditorprototype.xcworkspace
   ```

4. In Xcode, add your Apple Account under **Xcode → Settings → Accounts**. If you don't have an Apple Development certificate, select the account, open **Manage Certificates**, and create one.
5. Select the project in the navigator, then the **mobileeditorprototype** target. Under **Signing & Capabilities**, enable **Automatically manage signing** and select your team. If the bundle identifier is unavailable, change it to a unique one.
6. Select your iPhone in the run destination menu in Xcode's toolbar. If it isn't listed, choose **Manage Devices…** in that menu and complete pairing in Device Hub. With the iPhone selected, Xcode can register it and create a provisioning profile.
7. Press **Run** in Xcode to build and install the app. If the phone says the developer certificate is not trusted, open **Settings → General → VPN & Device Management**, select your developer account, and trust it. Then press **Run** again.

### Run again

After adding Expo Router, rebuild the development client and restart any Metro server you had running. If Metro reports an `EXPO_ROUTER_APP_ROOT` error, restart it with `bunx expo start --dev-client --clear`.

Once the development build is installed, start the development server from the prototype directory:

```sh
bunx expo start --dev-client
```

Open the installed app on your iPhone and connect to the development server. Keep the server running, ensure the phone and Mac can reach each other on the local network, and allow local network access if prompted. Stop the server with `Ctrl+C`.

JavaScript and styling changes, including changes to React props that use an installed native patch, can be loaded through the development server. Shake the iPhone and choose **Reload** from the development menu if Fast Refresh does not apply them.

The development build must be rebuilt and reinstalled when native code in a patch changes, a native dependency changes, or native configuration changes. Run `bun install` and `bunx expo prebuild --platform ios` again, then build and run the app with Xcode. A free Personal Team's provisioning profile expires after seven days, so the app may need to be rebuilt and reinstalled.

## Browser preview and lint

The browser preview (`bun run web`) is not supported: the web build of `expo-sqlite` has no full-text search, which the note store needs. Run `bun run lint` to check the prototype. Tailwind classes work on native React Native components through Uniwind and in the DOM editor through `editor.css`.

### Device Hub keyboard

If tapping the title shows a caret but no on-screen keyboard, turn off **Device → Keyboard → Simulate Hardware Keyboard** in Device Hub. **Device → Keyboard → Toggle Software Keyboard** shows or hides the keyboard for the currently focused input. This is a Device Hub setting and does not require rebuilding the app.

### System appearance

The editor follows the system light/dark appearance, including its background, text, native title, and status bar. The app config uses `userInterfaceStyle: "automatic"`. After updating from a light-only build, regenerate and rebuild the development app once using the native-change steps above; subsequent color styling changes use Fast Refresh.
