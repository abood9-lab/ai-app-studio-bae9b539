import type { AppPlatform } from "@/lib/app-platforms";

/** Installable builds are compiled in GitHub Actions, in the user's own repository. */
export const BUILD_WORKFLOW_PATH = ".github/workflows/codzer-build.yml";
export const BUILD_WORKFLOW_NAME = "Codzer build";
/** Artifact holding screenshots of the built app running on an emulator or simulator. */
export const PREVIEW_ARTIFACT = "app-preview";

export type BuildStatus = "queued" | "running" | "success" | "failed";

/** A type alias, not an interface, so it can be stored in a JSON column as is. */
export type BuildArtifact = {
  id: number;
  name: string;
  sizeBytes: number;
  expired: boolean;
};

export interface NativeBuild {
  id: string;
  platform: string;
  repo: string;
  repoUrl: string;
  runUrl: string;
  status: BuildStatus;
  artifacts: BuildArtifact[];
  failureLog: string;
  createdAt: string;
}

export interface BuildTarget {
  /** Button label, such as "Build APK". */
  action: string;
  /** What the user gets when the build succeeds. */
  produces: string;
  note?: string;
}

export const BUILD_TARGETS: Partial<Record<AppPlatform, BuildTarget>> = {
  android: {
    action: "Build APK",
    produces: "An installable Android APK and a screenshot of the app running on an emulator.",
  },
  flutter: {
    action: "Build APK",
    produces: "An installable Android APK and a screenshot of the app running on an emulator.",
  },
  desktop: {
    action: "Build desktop installers",
    produces:
      "A Windows installer (.exe), a macOS disk image (.dmg), a Linux AppImage and a screenshot of the app window.",
  },
  ios: {
    action: "Build for iPhone simulator",
    produces: "An iPhone simulator build and a screenshot of the app running on the simulator.",
    note: "Installing on a real iPhone needs an Apple Developer signing certificate, which this build does not use.",
  },
};

export function isFinalStatus(status: BuildStatus): boolean {
  return status === "success" || status === "failed";
}

export function statusFromRun(status: string, conclusion: string | null): BuildStatus {
  if (status !== "completed") return status === "queued" || status === "pending" ? "queued" : "running";
  return conclusion === "success" ? "success" : "failed";
}

const HEADER = `name: ${BUILD_WORKFLOW_NAME}
on: [push, workflow_dispatch]
permissions:
  contents: read
concurrency:
  group: codzer-build-\${{ github.ref }}
  cancel-in-progress: true
`;

const UPLOAD_PREVIEW = `      - name: Upload app preview
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: ${PREVIEW_ARTIFACT}
          path: codzer-preview/*.png
          if-no-files-found: ignore
`;

const ANDROID_EMULATOR = `      - name: Enable emulator acceleration
        continue-on-error: true
        run: |
          echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules
          sudo udevadm control --reload-rules
          sudo udevadm trigger --name-match=kvm
      - name: Run the app on an emulator
        continue-on-error: true
        uses: reactivecircus/android-emulator-runner@v2
        with:
          api-level: 34
          arch: x86_64
          target: google_apis
          disable-animations: true
          script: bash .github/codzer/android-preview.sh
${UPLOAD_PREVIEW}`;

const ANDROID_PREVIEW_SCRIPT = `#!/usr/bin/env bash
# Installs the built APK on the emulator, opens it and saves a screenshot.
set -euo pipefail
APK="$(find . -name '*.apk' -path '*outputs*' | head -n 1)"
if [ -z "$APK" ]; then echo "No APK found"; exit 1; fi
AAPT2="$(ls "$ANDROID_HOME"/build-tools/*/aapt2 | sort -V | tail -n 1)"
PKG="$("$AAPT2" dump packagename "$APK")"
adb install -r "$APK"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 15
mkdir -p codzer-preview
adb exec-out screencap -p > codzer-preview/screen-1.png
`;

const ANDROID_WORKFLOW = `${HEADER}jobs:
  build:
    name: Android APK
    runs-on: ubuntu-latest
    timeout-minutes: 45
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: "8.11.1"
      - name: Build debug APK
        run: |
          if [ -f ./gradlew ] && [ -f gradle/wrapper/gradle-wrapper.jar ]; then
            chmod +x ./gradlew
            ./gradlew assembleDebug --no-daemon --stacktrace
          else
            gradle assembleDebug --no-daemon --stacktrace
          fi
      - name: Upload APK
        uses: actions/upload-artifact@v4
        with:
          name: android-apk
          path: "**/build/outputs/apk/**/*.apk"
          if-no-files-found: error
${ANDROID_EMULATOR}`;

const FLUTTER_BUILD_SCRIPT = `#!/usr/bin/env bash
# Adds the Android runner when the project has none, then builds the APK.
set -euo pipefail
NAME="$(grep -m1 '^name:' pubspec.yaml | sed 's/^name:[[:space:]]*//' | tr -d "\\"'\\r")"
if [ -z "$NAME" ]; then NAME="app"; fi
if [ ! -f android/app/build.gradle ] && [ ! -f android/app/build.gradle.kts ]; then
  flutter create --platforms=android --project-name "$NAME" .
fi
flutter pub get
flutter build apk --release || flutter build apk --debug
`;

const FLUTTER_WORKFLOW = `${HEADER}jobs:
  build:
    name: Flutter APK
    runs-on: ubuntu-latest
    timeout-minutes: 45
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"
      - uses: subosito/flutter-action@v2
        with:
          channel: stable
          cache: true
      - name: Build APK
        run: bash .github/codzer/flutter-build.sh
      - name: Upload APK
        uses: actions/upload-artifact@v4
        with:
          name: android-apk
          path: build/app/outputs/flutter-apk/*.apk
          if-no-files-found: error
${ANDROID_EMULATOR}`;

const DESKTOP_WORKFLOW = `${HEADER}jobs:
  build:
    name: Desktop (\${{ matrix.label }})
    runs-on: \${{ matrix.os }}
    timeout-minutes: 45
    strategy:
      fail-fast: false
      matrix:
        include:
          - os: ubuntu-latest
            label: Linux
            target: --linux AppImage
          - os: windows-latest
            label: Windows
            target: --win nsis
          - os: macos-latest
            label: macOS
            target: --mac dmg
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - name: Install dependencies
        run: npm install
      - name: Compile sources
        run: npm run build --if-present
      - name: Package installer
        shell: bash
        env:
          CSC_IDENTITY_AUTO_DISCOVERY: "false"
        run: npx --yes electron-builder \${{ matrix.target }} --publish never -c.directories.output=codzer-release
      - name: Upload installer
        uses: actions/upload-artifact@v4
        with:
          name: desktop-\${{ matrix.label }}
          path: |
            codzer-release/*.AppImage
            codzer-release/*.exe
            codzer-release/*.dmg
          if-no-files-found: error
      - name: Run the app and take a screenshot
        if: matrix.os == 'ubuntu-latest'
        continue-on-error: true
        run: bash .github/codzer/desktop-preview.sh
${UPLOAD_PREVIEW}`;

const DESKTOP_PREVIEW_SCRIPT = `#!/usr/bin/env bash
# Opens the app on a virtual screen and saves a screenshot of its window.
set -euo pipefail
sudo apt-get update
sudo apt-get install -y xvfb imagemagick
mkdir -p codzer-preview
xvfb-run -a -s "-screen 0 1280x800x24" bash -c 'npx electron . --no-sandbox & sleep 15; import -window root codzer-preview/screen-1.png; kill %1 || true'
`;

const IOS_BUILD_SCRIPT = `#!/usr/bin/env bash
# Generates the Xcode project, builds for the iPhone simulator and zips the app.
set -euo pipefail
if [ -f project.yml ]; then
  brew install xcodegen
  xcodegen generate
fi
SCHEME="$(xcodebuild -list -json | python3 -c "import json,sys; print(json.load(sys.stdin)['project']['schemes'][0])")"
xcodebuild -scheme "$SCHEME" -sdk iphonesimulator -configuration Debug -derivedDataPath codzer-build -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
APP="$(find codzer-build/Build/Products -maxdepth 2 -name '*.app' | head -n 1)"
if [ -z "$APP" ]; then echo "No .app produced"; exit 1; fi
ditto -c -k --keepParent "$APP" ios-simulator-app.zip
echo "$APP" > codzer-app-path.txt
`;

const IOS_PREVIEW_SCRIPT = `#!/usr/bin/env bash
# Runs the built app on an iPhone simulator and saves a screenshot.
set -euo pipefail
APP="$(cat codzer-app-path.txt)"
DEVICE="$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print(next(x['udid'] for k in sorted(d, reverse=True) if 'iOS' in k for x in d[k] if 'iPhone' in x['name']))")"
xcrun simctl boot "$DEVICE"
xcrun simctl bootstatus "$DEVICE" -b
xcrun simctl install "$DEVICE" "$APP"
BUNDLE="$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")"
xcrun simctl launch "$DEVICE" "$BUNDLE"
sleep 12
mkdir -p codzer-preview
xcrun simctl io "$DEVICE" screenshot codzer-preview/screen-1.png
`;

const IOS_WORKFLOW = `${HEADER}jobs:
  build:
    name: iPhone simulator build
    runs-on: macos-latest
    timeout-minutes: 45
    steps:
      - uses: actions/checkout@v4
      - name: Build for the iPhone simulator
        run: bash .github/codzer/ios-build.sh
      - name: Upload simulator build
        uses: actions/upload-artifact@v4
        with:
          name: ios-simulator-app
          path: ios-simulator-app.zip
          if-no-files-found: error
      - name: Run the app on a simulator
        continue-on-error: true
        run: bash .github/codzer/ios-preview.sh
${UPLOAD_PREVIEW}`;

export type BuildPlan =
  | { ok: true; files: Array<{ path: string; content: string }> }
  | { ok: false; reason: string };

/** Chooses the build pipeline for a project and checks the files that pipeline cannot work without. */
export function planNativeBuild(platform: AppPlatform, paths: readonly string[]): BuildPlan {
  const has = (test: (path: string) => boolean) => paths.some(test);
  const workflow = (content: string, extra: Array<{ path: string; content: string }>): BuildPlan => ({
    ok: true,
    files: [{ path: BUILD_WORKFLOW_PATH, content }, ...extra],
  });

  if (platform === "android") {
    if (!has((p) => p === "settings.gradle.kts" || p === "settings.gradle"))
      return { ok: false, reason: "This Android project has no settings.gradle.kts file at its top level." };
    if (!has((p) => p.endsWith("AndroidManifest.xml")))
      return { ok: false, reason: "This Android project has no AndroidManifest.xml file." };
    return workflow(ANDROID_WORKFLOW, [
      { path: ".github/codzer/android-preview.sh", content: ANDROID_PREVIEW_SCRIPT },
    ]);
  }
  if (platform === "flutter") {
    if (!has((p) => p === "pubspec.yaml") || !has((p) => p === "lib/main.dart"))
      return { ok: false, reason: "A Flutter build needs pubspec.yaml and lib/main.dart." };
    return workflow(FLUTTER_WORKFLOW, [
      { path: ".github/codzer/flutter-build.sh", content: FLUTTER_BUILD_SCRIPT },
      { path: ".github/codzer/android-preview.sh", content: ANDROID_PREVIEW_SCRIPT },
    ]);
  }
  if (platform === "desktop") {
    if (!has((p) => p === "package.json"))
      return {
        ok: false,
        reason: "Desktop installers are built from Electron projects, which need a package.json file.",
      };
    return workflow(DESKTOP_WORKFLOW, [
      { path: ".github/codzer/desktop-preview.sh", content: DESKTOP_PREVIEW_SCRIPT },
    ]);
  }
  if (platform === "ios") {
    if (!has((p) => p === "project.yml" || /\.xcodeproj\//.test(p)))
      return { ok: false, reason: "An iPhone build needs a project.yml file for XcodeGen." };
    return workflow(IOS_WORKFLOW, [
      { path: ".github/codzer/ios-build.sh", content: IOS_BUILD_SCRIPT },
      { path: ".github/codzer/ios-preview.sh", content: IOS_PREVIEW_SCRIPT },
    ]);
  }
  return {
    ok: false,
    reason:
      "Installable builds are available for Android, Flutter, desktop and iPhone projects. Choose one of those platforms first.",
  };
}

/** True when the assistant asked the app to start an installable build. */
export function wantsNativeBuild(text: string): boolean {
  return /<nativeBuild\s*\/?>/i.test(text);
}
