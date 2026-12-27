import { Capacitor, registerPlugin } from '@capacitor/core';

const BuildInfo = registerPlugin('IdelisBuildInfo');

export async function resolveDebugBuild({ isNative, getPlatform, getBuildInfo, webDevelopment }) {
  try {
    const native = isNative();
    if (native === false) return webDevelopment === true;
    if (native !== true) return false;
    if (getPlatform() !== 'android') return false;
    const result = await getBuildInfo();
    return result.debuggable === true;
  } catch {
    return false;
  }
}

// The Android package determines native debug access regardless of Vite mode.
export const isDebugBuild = () => resolveDebugBuild({
  isNative: () => Capacitor.isNativePlatform(),
  getPlatform: () => Capacitor.getPlatform(),
  getBuildInfo: () => BuildInfo.getBuildInfo(),
  webDevelopment: import.meta.env?.DEV === true,
});
