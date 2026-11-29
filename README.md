# Spin & Bond — Android APK project

This Android project packages the existing Spin & Bond game (HTML/CSS/JavaScript) inside an Android WebView hosted by a Kotlin + Jetpack Compose app. The original game UI, five modes, 10 prompts per mode, six-digit Firestore rooms, live room updates, wheel, dice, score and turns are kept in `app/src/main/assets/`.

## 1. Configure Firebase

Open `app/src/main/assets/script.js` and replace the placeholder values in `firebaseConfig` with the Firebase **Web app** config from Firebase Console → Project settings → General → Your apps.

Enable Cloud Firestore in the same Firebase project. The game stores rooms in `gameRooms/{sixDigitRoomCode}`.

For a private prototype only, the original setup guide used these permissive rules:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /gameRooms/{roomId} {
      allow read, create, update: if true;
      allow delete: if false;
    }
  }
}
```

**Security warning:** These rules let anyone who knows or guesses a room code read or modify room data. They are for temporary testing only, not a public launch. Add Firebase Authentication and server-side membership/turn validation before sharing publicly. Restrict your Firebase API key to the required APIs and app domains where applicable.

## 2. GitHub Actions build

1. Create a GitHub repository, e.g. `Spin-Bond-Android`.
2. Upload all files and folders from this project to the repository root (including the hidden `.github` folder).
3. Commit to the `main` branch.
4. Open the repository → **Actions** → **Spin & Bond Android APK**.
5. Wait for the green successful run.
6. Open that run and download `Spin-and-Bond-Debug-APK` and `Spin-and-Bond-Release-APK` from Artifacts.

You can also trigger a build manually using **Actions → Spin & Bond Android APK → Run workflow**.

## 3. APK signing note

Both variants are built for testing. The release variant currently uses the debug signing configuration so it can be installed for testing. Before Play Store distribution, create a private release keystore and configure its values as GitHub Actions Secrets; never commit the keystore or passwords.

## 4. Project layout

- `app/src/main/assets/index.html` — existing game screen
- `app/src/main/assets/style.css` — existing responsive glass UI
- `app/src/main/assets/script.js` — existing Firebase, prompts, wheel, dice and scoring logic
- `app/src/main/java/com/madhu/spinbond/MainActivity.kt` — Kotlin Compose host and WebView integration
- `.github/workflows/android.yml` — automatic Debug + Release APK workflow

The app uses a secure local HTTPS origin (`appassets.androidplatform.net`) so the existing JavaScript ES modules can load Firebase's hosted SDK. The image picker is bridged to Android's photo picker.
