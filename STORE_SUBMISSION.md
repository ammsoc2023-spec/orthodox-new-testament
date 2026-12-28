# Publishing Orthodox New Testament & Commentary to the App Store and Google Play

This guide is for Zoran, on a Mac. The app is wrapped with [Capacitor](https://capacitorjs.com/), which puts the
same web app (all 27 books, search and read-aloud) inside a real iPhone/iPad app and Android app.

- App name: **Orthodox New Testament** (store listing name: **Orthodox New Testament & Commentary**)
- Bundle ID / package name: `com.zb.orthodoxnt`
- iOS project: `ios/App/App.xcodeproj`
- Android project: `android/`

---

## 1. Before you start

| What | Why | Cost |
| --- | --- | --- |
| [Apple Developer Program](https://developer.apple.com/programs/) membership | Needed to upload to the App Store | USD $99 / year |
| [Google Play Console](https://play.google.com/console/signup) account | Needed to upload to Google Play | USD $25 one-time |
| **Xcode** (from the Mac App Store) | Builds, signs and uploads the iOS app | Free |
| **Android Studio** ([download](https://developer.android.com/studio)) | Builds and signs the Android `.aab` | Free |
| **Node.js 24 or newer** ([nodejs.org](https://nodejs.org/)) | Builds the web app and runs Capacitor | Free |

**Rights check before submitting:** the English text (World English Bible) is public domain. The Macedonian text
(MK2006D, © Bible Society of Macedonia 2006) is copyrighted. Apple and Google both ask you to confirm you have the
rights to everything in the app, so confirm permission from the Bible Society of Macedonia (or decide to publish an
English-only version) before you submit.

**New personal Google Play accounts:** Google requires a closed test with at least **12 testers for 14 days in a row**
before you can apply to publish publicly. Plan for this extra two weeks.

---

## 2. Get the code onto your Mac

Open **Terminal** and run:

```bash
# First time only:
git clone https://github.com/ammsoc2023-spec/orthodox-new-testament.git
cd orthodox-new-testament

# Every later time (to get the newest version):
cd orthodox-new-testament
git pull
```

Then, **right after cloning or pulling**, install and build the mobile version:

```bash
npm install
npm run mobile:sync
```

`npm run mobile:sync` builds the app with root paths (`VITE_BASE=/ npm run build`) and copies it, including all
27 book files in `data/books/`, into the iOS and Android projects. The copied web files
(`ios/App/App/public/` and `android/app/src/main/assets/public/`) are not stored in Git, so this step is required.
Run it again whenever the app content or code changes, before building a new store version.

---

## 3. Apple App Store (iPhone / iPad)

1. Open the iOS project in Xcode:
   ```bash
   npx cap open ios
   ```
2. In Xcode, click the blue **App** project in the left sidebar, select the **App** target, then open
   **Signing & Capabilities**. Tick **Automatically manage signing** and choose your Apple Developer account under
   **Team**. The Bundle Identifier should be `com.zb.orthodoxnt`.
3. In the toolbar at the top, set the run destination to **Any iOS Device (arm64)** (not a simulator).
4. Menu **Product → Archive**. Wait for the build to finish; the **Organizer** window opens.
5. Select the new archive and click **Distribute App → App Store Connect → Distribute** (accept the defaults).
6. Go to [App Store Connect](https://appstoreconnect.apple.com/) → **Apps → + → New App**:
   - Platform: iOS
   - Name: `Orthodox New Testament & Commentary`
   - Primary language: English
   - Bundle ID: `com.zb.orthodoxnt` (register it first at
     [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list) if it is not listed)
   - SKU: `orthodoxnt`
7. Wait for the build to finish processing (usually 5–30 minutes; Apple emails you), then select it under the
   version's **Build** section.
8. Fill in the listing (see section 5), upload screenshots, answer **App Privacy** with **No, we do not collect data**,
   then click **Add for Review → Submit**.

Tip: to try the app on your own iPhone first, connect the iPhone, choose it as the destination in Xcode and press ▶ Run.

---

## 4. Google Play Store (Android)

1. Open the Android project in Android Studio:
   ```bash
   npx cap open android
   ```
   Let Gradle sync finish the first time (it downloads Android components).
2. Menu **Build → Generate Signed App Bundle or APK… → Android App Bundle → Next**.
3. Under **Key store path**, click **Create new…**, choose a safe folder **outside** the repo, set passwords and fill in
   the certificate details. Click **OK**, then **Next**.
   **Keep this keystore file and its passwords safe and backed up.** Every future update must be signed with the same key.
4. Choose **release**, tick the signature versions, and click **Create**. The file is written to
   `android/app/release/app-release.aab`.
5. In [Google Play Console](https://play.google.com/console/) click **Create app**:
   - App name: `Orthodox New Testament & Commentary`
   - Default language: English
   - App or game: App · Free or paid: Free
6. Complete the **Dashboard** setup tasks (privacy policy, ads: **No ads**, app access: all features available without
   login, content rating questionnaire, target audience, Data safety: **No data collected**, etc.).
7. Go to **Testing → Closed testing → Create track**, create a release, upload the `.aab`, add your testers'
   email addresses (at least 12 for a new personal account) and keep the test running for 14 days.
8. After the closed test, apply for production access, then **Production → Create new release**, upload the `.aab`
   (or promote the tested release) and send it for review.

Tip: to try it on an Android phone, enable USB debugging, connect the phone and press ▶ Run in Android Studio.

---

## 5. Store listing (ready to copy)

**App name**
```
Orthodox New Testament & Commentary
```

**Bundle ID / package name**
```
com.zb.orthodoxnt
```
To change it: edit `appId` in `capacitor.config.ts`, then run `npm run mobile:sync`. Also update
`applicationId` in `android/app/build.gradle` if it does not change automatically, and check the Bundle Identifier in
Xcode (Signing & Capabilities). The ID cannot be changed after the first store release, so choose it before submitting.

**Privacy Policy URL**
```
https://ammsoc2023-spec.github.io/orthodox-new-testament/privacy.html
```

**Support URL**
```
https://github.com/ammsoc2023-spec/orthodox-new-testament/issues
```

**Marketing URL (optional)**
```
https://ammsoc2023-spec.github.io/orthodox-new-testament/
```

**Subtitle (App Store, max 30 characters)**
```
English & Macedonian Bible
```

**Short description (Google Play, max 80 characters)**
```
Bilingual English & Macedonian New Testament with Orthodox commentary.
```

**Promotional text (App Store, optional)**
```
Read the New Testament in English and Macedonian, with Orthodox commentary and read-aloud. Works offline.
```

**Full description**
```
Orthodox New Testament & Commentary is a bilingual study app for the New Testament, prepared for the faithful of
St Nicholas Macedonian Orthodox Church, Bankstown.

• All 27 books of the New Testament in English (World English Bible) and Macedonian
• Orthodox commentary for each section
• Read-aloud with the voices on your phone, including adjustable speed
• Search across scripture and commentary
• Light and dark themes, adjustable font size
• Works fully offline — no account, no ads, no tracking

Developed and published by ZB, Copyright 2026.
```

**Category:** Books (secondary: Reference) · **Content rating:** Everyone / 4+

**Keywords (App Store, max 100 characters)**
```
orthodox,bible,new testament,macedonian,commentary,православен,нов завет,толкување,church
```

**Privacy answers**
- Apple **App Privacy**: "No, we do not collect data from this app".
- Google **Data safety**: "Does your app collect or share any of the required user data types?" → **No**.
- Google **Ads**: No, the app contains no ads.

**Graphics** (in `store-assets/`)
- `app-store-icon-1024.png` — 1024×1024 App Store icon, no transparency (already built into the iOS app too).
- `play-store-icon-512.png` — 512×512 Google Play icon.
- `feature-graphic-1024x500.png` — 1024×500 Google Play feature graphic.

**Screenshots:** take them on your phone or in the Xcode / Android Studio simulators (iPhone 6.9" or 6.5" display for
Apple; phone screenshots for Google Play).

---

## 6. Updating the app later

1. `git pull`
2. `npm install && npm run mobile:sync`
3. Increase the version number:
   - iOS: Xcode → App target → **General → Version** (e.g. 1.0 → 1.1) and **Build** (must go up every upload).
   - Android: `versionCode` (whole number, must go up every upload) and `versionName` in `android/app/build.gradle`.
4. Archive / build the signed bundle again and upload it.

## Notes

- Read-aloud uses the voices installed on the phone (`window.speechSynthesis`), which works inside the iOS and
  Android app. The optional online Azure voice (`/api/tts`) is not configured, so the app simply uses device voices.
- App icons and splash screens can be redrawn with `python3 scripts/make-store-assets.py` (needs Python Pillow).
