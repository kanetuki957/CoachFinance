import { Capacitor, registerPlugin } from '@capacitor/core';

const BuildInfo = registerPlugin('IdelisBuildInfo');

// Vite's DEV flag describes the web bundle, not the Android build variant.
export async function isDebugBuild() {
  if (!Capacitor.isNativePlatform()) return import.meta.env.DEV;
  if (Capacitor.getPlatform() !== 'android') return false;
  try {
    const result = await BuildInfo.getBuildInfo();
    return result.debuggable === true;
  } catch {
    return false;
  }
}
