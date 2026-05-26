import type { NextConfig } from "next";

const appBaseUrl = process.env.APP_BASE_URL;
const allowedDevOrigins = (() => {
  if (!appBaseUrl) {
    return undefined;
  }

  try {
    const { hostname } = new URL(appBaseUrl);
    return hostname ? [hostname] : undefined;
  } catch {
    return undefined;
  }
})();

const nextConfig: NextConfig = {
  allowedDevOrigins,
};

export default nextConfig;
