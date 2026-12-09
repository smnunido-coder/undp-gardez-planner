import type { Metadata } from "next";

export const metadata: Metadata = { title: "Install UNDP SE Missions" };

export default function DownloadPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-10">
      <p className="text-sm font-medium text-primary">UNDP South-East · Gardez</p>
      <h1 className="mt-1 text-3xl font-semibold text-navy">UNDP SE Missions</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Android app for the field planner. It opens the same site the office already uses, so updates on the website appear in the app. There is no Play Store. Share this page or the APK on WhatsApp.
      </p>
      <a href="/download/undp-se-missions.apk" className="mt-6 inline-flex h-12 items-center justify-center rounded-md bg-primary px-5 text-base font-medium text-white">
        Download the Android app
      </a>
      <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm leading-6">
        <li>Download the file on the phone.</li>
        <li>Open it. If Android asks, allow install from this browser or from Files.</li>
        <li>Tap Install, then Open.</li>
        <li>Sign in with your last name and password. The phone keeps you signed in.</li>
      </ol>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Version 1.0.0. Works on Android 8 and newer. The camera, photos, and location are asked only when you take a picture or use your location.
      </p>
    </main>
  );
}
