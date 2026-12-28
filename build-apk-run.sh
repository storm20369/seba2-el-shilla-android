#!/usr/bin/env bash
export JAVA_HOME=/workspace/tools/jdk
export ANDROID_HOME=/workspace/tools/sdk
export ANDROID_SDK_ROOT=/workspace/tools/sdk
export PATH=$JAVA_HOME/bin:$PATH
cd /workspace/racing-game/android
/workspace/tools/gradle/gradle-8.7/bin/gradle assembleDebug --no-daemon --console=plain --stacktrace
echo "GRADLE_EXIT=$?"
ls -la /workspace/racing-game/android/app/build/outputs/apk/debug/ || true
