# BeeSync Android field app

Offline-first React Native CLI app for apiary field teams. This is an Android-only assignment target; it does not use Expo.

## What is in the current mobile slice

- Overview with apiary, hive, sync-queue, recent inspection, and movement summaries.
- Hive register with offline create, edit, and honey-kg adjustments.
- Inspection capture with optional GPS and up to three compressed camera photos.
- Photo files stored in the app-private `DocumentDirectoryPath` and retried independently during upload.
- Hive movement for a selected group from one source apiary, with separate departure and arrival GPS checkpoints.
- SQLite tables for apiaries, hives, inspections, movements, per-photo upload status, and an idempotent sync outbox.
- Network status badge and a sync attempt when connectivity returns.

The mobile sync client uses `POST /api/media`, `POST /api/sync/batch`, and `GET /api/sync/pull`. Start the sibling `backend` service with a configured `.env`; use its demo seed for the included local apiaries and hives.

## Run on Android

Use Node.js 22.11 or newer and install the Android Studio SDK, platform tools, and a running emulator or connected Android device.

```sh
npm install
npm start
```

In a second terminal:

```sh
npm run android
```

The Android emulator connects to a backend running on the host through `http://10.0.2.2:4000`. Cleartext is permitted only for that emulator host. Use HTTPS when connecting to a real device or a deployed service.

## Local storage

SQLite database: `beesync-field.sqlite` in the Android app's private database directory.

Captured photos are copied under the app's private document directory in `inspection-media/`. The app asks for camera/location permission only when the field user taps the related capture button; it does not poll GPS in the background.
