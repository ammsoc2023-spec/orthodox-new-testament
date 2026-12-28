import type { CapacitorConfig } from "@capacitor/cli";

// Native iOS / Android wrapper for the App Store and Google Play.
// Build the web app with root-relative paths first: npm run mobile:sync
const config: CapacitorConfig = {
  appId: "com.zb.orthodoxnt",
  appName: "Orthodox New Testament",
  webDir: "dist",
  backgroundColor: "#7a1c2a",
  ios: {
    contentInset: "automatic",
    backgroundColor: "#7a1c2a",
  },
  android: {
    backgroundColor: "#7a1c2a",
  },
};

export default config;
