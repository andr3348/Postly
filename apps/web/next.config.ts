import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // La media de R2 ya se renderiza con `unoptimized`; para la demo no usamos
  // Cloudflare Images. Esto evita depender de /_next/image en Workers free.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

if (process.env.NODE_ENV === "development") {
  void initOpenNextCloudflareForDev();
}
