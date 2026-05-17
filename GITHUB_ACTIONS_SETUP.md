# GitHub Actions Setup Guide - QuickHelp v2 APK Build

## Overview

This guide explains how to set up GitHub Actions for automated APK builds.

**Status:** ✅ Workflow file created at `.github/workflows/build-apk.yml`

---

## Prerequisites

1. **GitHub Account**
   - Create account at https://github.com
   - Free tier includes GitHub Actions

2. **GitHub Repository**
   - Create new repository
   - Or use existing repository

3. **Git Installed**
   - Already done in this sandbox

---

## Step 1: Create GitHub Repository

### Option A: Create New Repository

1. Go to https://github.com/new
2. Enter repository name: `quickhelp-v2`
3. Choose visibility: Public (for free Actions) or Private
4. Click "Create repository"

### Option B: Use Existing Repository

If you already have a GitHub repository, skip to Step 2.

---

## Step 2: Add Remote and Push Code

### Add Remote
```bash
cd /home/ubuntu/quickhelp-v2

# Add GitHub remote
git remote add origin https://github.com/YOUR_USERNAME/quickhelp-v2.git

# Verify
git remote -v
```

### Push Code
```bash
# Rename branch to main (GitHub default)
git branch -M main

# Push code
git push -u origin main
```

---

## Step 3: Verify Workflow File

The workflow file should already exist at:
```
.github/workflows/build-apk.yml
```

**Workflow Details:**
- **Name:** Build APK
- **Triggers:**
  - Push to main/develop branches
  - Pull requests to main/develop
  - Manual trigger (workflow_dispatch)
- **Jobs:**
  - Setup Java 11
  - Setup Node.js
  - Setup Android SDK
  - Install dependencies
  - Build APK
  - Upload artifact
  - Create release (on tags)

---

## Step 4: Trigger First Build

### Method 1: Manual Trigger (Recommended for First Build)

1. Go to GitHub repository
2. Click "Actions" tab
3. Click "Build APK" workflow
4. Click "Run workflow" button
5. Select branch: `main`
6. Click "Run workflow"

### Method 2: Push Trigger

```bash
# Make a change
echo "# Build test" >> README.md

# Commit and push
git add README.md
git commit -m "Trigger build"
git push origin main
```

### Method 3: Tag Trigger (for Releases)

```bash
# Create tag
git tag v1.0.0

# Push tag
git push origin v1.0.0
```

---

## Step 5: Monitor Build

### Watch Build Progress

1. Go to GitHub repository
2. Click "Actions" tab
3. Click the running workflow
4. Watch real-time logs

### Build Stages
```
✓ Checkout code (1-2 min)
✓ Setup Java 11 (1-2 min)
✓ Setup Node.js (1-2 min)
✓ Setup Android SDK (2-3 min)
✓ Install dependencies (2-3 min)
✓ Build APK (5-10 min)
✓ Upload artifact (1-2 min)
```

**Total Time:** 15-25 minutes for first build

---

## Step 6: Download APK

### From Artifacts

1. Go to completed workflow run
2. Scroll to "Artifacts" section
3. Click "quickhelp-apk" to download
4. Extract ZIP file
5. Find `app-release.apk`

### From Release (If Tagged)

1. Go to "Releases" tab
2. Find release matching tag (e.g., v1.0.0)
3. Download `app-release.apk` from release

---

## Workflow Configuration

### Edit Workflow File

Edit `.github/workflows/build-apk.yml`:

```yaml
name: Build APK

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    # ... rest of workflow
```

### Customize Triggers

**Build on specific paths:**
```yaml
on:
  push:
    branches: [ main ]
    paths:
      - 'apps/mobile/**'
      - '.github/workflows/build-apk.yml'
```

**Build on schedule:**
```yaml
on:
  schedule:
    - cron: '0 2 * * *'  # Daily at 2 AM UTC
```

---

## Advanced Configuration

### Environment Variables

Add secrets for sensitive data:

1. Go to Settings → Secrets and variables → Actions
2. Click "New repository secret"
3. Add secrets:
   - `KEYSTORE_PASSWORD`
   - `KEY_ALIAS`
   - `KEY_PASSWORD`

Use in workflow:
```yaml
env:
  KEYSTORE_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
```

### Matrix Builds

Build for multiple configurations:

```yaml
strategy:
  matrix:
    java-version: [11, 17]
    node-version: [18, 20]
```

### Conditional Steps

Run steps conditionally:

```yaml
- name: Upload to Play Store
  if: startsWith(github.ref, 'refs/tags/')
  run: # upload command
```

---

## Troubleshooting

### Build Fails with "Gradle not found"

**Solution:** Gradle is installed as part of Android SDK setup

### Build Fails with "Java version mismatch"

**Solution:** Workflow specifies Java 11, which is compatible

### Build Fails with "Out of memory"

**Solution:** GitHub Actions provides 7 GB RAM, usually sufficient

**If still failing:**
- Reduce build size
- Enable ProGuard/R8
- Split into multiple jobs

### Artifact Not Found

**Solution:** 
- Check workflow logs for build errors
- Verify APK was created
- Check output path

### Release Not Created

**Solution:**
- Make sure to push tag: `git push origin v1.0.0`
- Tag must match pattern: `v*`
- Check workflow permissions

---

## Optimization Tips

### Faster Builds

1. **Cache Dependencies**
   ```yaml
   - uses: actions/cache@v3
     with:
       path: ~/.gradle/caches
       key: ${{ runner.os }}-gradle-${{ hashFiles('**/*.gradle') }}
   ```

2. **Parallel Jobs**
   ```yaml
   jobs:
     build:
       runs-on: ubuntu-latest
     test:
       runs-on: ubuntu-latest
   ```

3. **Conditional Steps**
   - Skip unnecessary steps
   - Run only on specific branches

### Smaller APKs

1. Enable ProGuard/R8 in build.gradle
2. Remove unused dependencies
3. Use WebP for images
4. Enable code splitting

---

## Security Best Practices

### Protect Secrets

1. Never commit secrets to git
2. Use GitHub Secrets for sensitive data
3. Rotate secrets regularly
4. Limit secret access

### Code Signing

1. Create keystore locally
2. Store keystore in GitHub Secrets
3. Use in workflow for signing
4. Never commit keystore to git

### Branch Protection

1. Go to Settings → Branches
2. Add branch protection rule
3. Require status checks to pass
4. Require reviews before merge

---

## Monitoring & Alerts

### Email Notifications

GitHub sends emails for:
- Build failures
- Workflow completion
- Pull request reviews

### Slack Integration

Connect Slack for notifications:

1. Install GitHub app in Slack
2. Subscribe to repository
3. Get notifications in Slack channel

### Custom Alerts

Add custom notification step:

```yaml
- name: Notify on failure
  if: failure()
  uses: 8398a7/action-slack@v3
  with:
    status: ${{ job.status }}
    text: 'Build failed!'
    webhook_url: ${{ secrets.SLACK_WEBHOOK }}
```

---

## Continuous Deployment

### Auto-Deploy to Play Store

1. Add Google Play credentials to Secrets
2. Add deployment step to workflow
3. Automatically upload APK to Play Store

```yaml
- name: Upload to Play Store
  if: startsWith(github.ref, 'refs/tags/')
  uses: r0adkll/upload-google-play@v1
  with:
    serviceAccountJsonPlainText: ${{ secrets.PLAY_STORE_KEY }}
    packageName: com.quickhelp
    releaseFiles: 'app-release.aab'
    track: internal
```

---

## Troubleshooting Checklist

- [ ] Repository created on GitHub
- [ ] Code pushed to main branch
- [ ] Workflow file exists at `.github/workflows/build-apk.yml`
- [ ] Workflow file is valid YAML
- [ ] Build triggered successfully
- [ ] Build completed without errors
- [ ] APK artifact available
- [ ] APK can be downloaded
- [ ] APK can be installed on device

---

## Next Steps

1. **Create GitHub Repository**
   - Go to https://github.com/new
   - Create repository

2. **Push Code**
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/quickhelp-v2.git
   git branch -M main
   git push -u origin main
   ```

3. **Trigger Build**
   - Go to Actions tab
   - Click "Build APK"
   - Click "Run workflow"

4. **Download APK**
   - Wait for build to complete
   - Download artifact
   - Test on device

5. **Configure Signing (Optional)**
   - Create keystore
   - Add to GitHub Secrets
   - Update workflow

---

## Support

For issues:
- Check GitHub Actions documentation: https://docs.github.com/en/actions
- Review workflow logs for errors
- Check troubleshooting section above
- Ask in GitHub community forums

---

**Status:** ✅ **READY FOR GITHUB ACTIONS BUILD**

Follow the steps above to set up automated APK builds! 🚀
