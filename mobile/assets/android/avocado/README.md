# Android notification icon assets

The Android launcher icon remains `mobile/assets/icon.png` and is configured in `mobile/app.json`.

The `res/drawable-*/ic_stat_avocado.png` files are the density-specific, monochrome status-bar icon assets. The Expo config plugin `plugins/with-android-notification-icon.js` copies these into the generated Android project and configures Firebase Cloud Messaging's default notification icon and color during prebuild.

Do not copy the `mipmap-*` launcher resources over the Expo-generated launcher icon unless the product icon is intentionally being changed.
