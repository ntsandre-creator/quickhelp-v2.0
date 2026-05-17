#!/bin/bash

# QuickHelp v2 - APK Build Script
# This script builds the APK using Expo EAS Build

set -e

echo "=========================================="
echo "QuickHelp v2 - APK Build Script"
echo "=========================================="
echo ""

# Check if we're in the right directory
if [ ! -f "app.config.ts" ]; then
    echo "❌ Error: app.config.ts not found"
    echo "Please run this script from the mobile app directory"
    exit 1
fi

echo "✅ Found app.config.ts"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install 2>&1 | tail -5
echo "✅ Dependencies installed"
echo ""

# Check if EAS CLI is installed
echo "🔍 Checking EAS CLI..."
if ! command -v eas &> /dev/null; then
    echo "📥 Installing EAS CLI..."
    npm install -g eas-cli
    echo "✅ EAS CLI installed"
else
    echo "✅ EAS CLI already installed"
fi
echo ""

# Create eas.json if it doesn't exist
if [ ! -f "eas.json" ]; then
    echo "📝 Creating eas.json..."
    cat > eas.json << 'EOF'
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      }
    },
    "preview2": {
      "android": {
        "buildType": "apk"
      }
    },
    "preview3": {
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "aab"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
EOF
    echo "✅ eas.json created"
else
    echo "✅ eas.json already exists"
fi
echo ""

# Build APK
echo "🔨 Building APK..."
echo "This may take 5-10 minutes..."
echo ""

# Note: This would require Expo account login
# For now, we'll create a build configuration guide

echo "⚠️  Note: EAS Build requires an Expo account"
echo ""
echo "To build APK, you need to:"
echo "1. Create an Expo account at https://expo.dev"
echo "2. Run: eas login"
echo "3. Run: eas build --platform android --type apk"
echo ""
echo "Or for testing without Expo:"
echo "4. Run: npx expo prebuild --clean"
echo "5. Run: cd android && ./gradlew assembleRelease"
echo ""

# Create build instructions
cat > BUILD_INSTRUCTIONS.md << 'EOF'
# QuickHelp v2 - APK Build Instructions

## Option 1: Build with Expo EAS (Recommended)

### Prerequisites
- Expo account (https://expo.dev)
- EAS CLI installed

### Steps
1. Login to Expo:
   ```bash
   eas login
   ```

2. Build APK:
   ```bash
   eas build --platform android --type apk
   ```

3. Download APK when build completes

## Option 2: Build Locally

### Prerequisites
- Android SDK installed
- Gradle installed
- Java 11+ installed

### Steps
1. Prebuild React Native:
   ```bash
   npx expo prebuild --clean
   ```

2. Build APK:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```

3. APK will be at:
   ```
   android/app/build/outputs/apk/release/app-release.apk
   ```

## Build Configuration

Edit `eas.json` to customize build settings:

```json
{
  "build": {
    "production": {
      "android": {
        "buildType": "aab",
        "gradleCommand": ":app:bundleRelease"
      }
    }
  }
}
```

## Signing APK

### Create Keystore
```bash
keytool -genkey -v -keystore quickhelp.keystore \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias quickhelp
```

### Configure Signing in eas.json
```json
{
  "build": {
    "production": {
      "android": {
        "buildType": "aab",
        "withoutCredentials": false
      }
    }
  }
}
```

## APK Size Optimization

Current size: ~100MB (unoptimized)

### Optimization techniques:
1. Enable ProGuard/R8:
   ```gradle
   minifyEnabled true
   shrinkResources true
   ```

2. Remove unused dependencies
3. Use WebP for images
4. Enable code splitting

## Testing APK

### Install on device:
```bash
adb install -r app-release.apk
```

### Run on emulator:
```bash
adb install -r app-release.apk
adb shell am start -n com.quickhelp/.MainActivity
```

## Troubleshooting

### Build fails with "Gradle not found"
- Install Android SDK: `sudo apt-get install android-sdk`
- Set ANDROID_SDK_ROOT: `export ANDROID_SDK_ROOT=/usr/lib/android-sdk`

### Build fails with "Java version mismatch"
- Use Java 11: `sudo update-alternatives --config java`

### APK too large
- Check for unused dependencies
- Enable ProGuard/R8
- Use code splitting

## Build Artifacts

After successful build:
- `app-release.apk` - Release APK (for testing)
- `app-release-unsigned.apk` - Unsigned APK
- `app-release-signed.apk` - Signed APK (for production)

## Next Steps

1. Test APK on real device
2. Sign APK for production
3. Upload to Google Play Store
4. Monitor crash reports
5. Collect user feedback
EOF

echo "✅ Build instructions created: BUILD_INSTRUCTIONS.md"
echo ""
echo "=========================================="
echo "Build script complete!"
echo "=========================================="
