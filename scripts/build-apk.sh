#!/usr/bin/env bash
# Local APK build (no Android Studio, no GitHub needed).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export JAVA_HOME="${JAVA_HOME:-/workspace/tools/jdk}"
export ANDROID_HOME="${ANDROID_HOME:-/workspace/tools/sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"

node "$ROOT/scripts/build-client.mjs"

GRADLE_BIN="${GRADLE_BIN:-/workspace/tools/gradle/gradle-8.7/bin/gradle}"
cd "$ROOT/android"
"$GRADLE_BIN" assembleDebug --no-daemon

APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
OUT="/downloads/seba2-el-shilla-v0.1.apk"
cp "$APK" "$OUT"
echo "APK: $OUT ($(du -h "$OUT" | cut -f1))"
