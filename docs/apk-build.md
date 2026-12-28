# Building «سباق الشلة» as an APK

Two routes, both free.

## 1. GitHub Actions (preferred)
Repo on his account `storm20369`, workflow `.github/workflows/build-apk.yml`.
Every push to `main` builds the APK and attaches it to a release tagged
`v0.<run number>`:
`https://github.com/storm20369/<repo>/releases/download/v0.<n>/seba2-el-shilla-v0.<n>.apk`

Needs a signed-in GitHub session or a repo token for `storm20369`.
The workflow builds a debug APK; Gradle makes a fresh debug keystore per
machine, so cross-machine updates need an uninstall (wipes settings). For
install-over updates, add a fixed keystore as a base64 secret and a signingConfig.

## 2. Local build (this workspace)
- JDK 17 at `/workspace/tools/jdk`
- Android SDK at `/workspace/tools/sdk`: `platforms/android-34`,
  `build-tools/34.0.0`, `platform-tools`, `licenses/android-sdk-license`
- Gradle 8.7 at `/workspace/tools/gradle/gradle-8.7`

Then `bash scripts/build-apk.sh` -> `/downloads/seba2-el-shilla-v0.1.apk`.
The overlay filesystem is slow unpacking the SDK; unzip one package per call.

## App layout
`MainActivity` is a fullscreen WebView over `WebViewAssetLoader`, loading
`https://appassets.androidplatform.net/assets/index.html` so the page has a real
HTTPS origin (ES modules, fetch, WebRTC all work). The whole client (Three.js,
Rapier with the wasm inlined as a data URL, PeerJS) is copied into
`android/app/src/main/assets` by `scripts/build-client.mjs`, so the app runs
offline apart from online rooms. Package `com.storm.seba2elshilla`, label
«سباق الشلة», landscape.
