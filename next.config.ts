import type { NextConfig } from "next";

const isCapacitorStatic = process.env.CAPACITOR_STATIC === "true";

const nextConfig: NextConfig = {
  ...(isCapacitorStatic ? { output: "export" } : {}),
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
