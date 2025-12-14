import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  images: { unoptimized: true },
  trailingSlash: true,
  reactStrictMode: true,
  // Note: headers() is not supported with "output: export"
  // For FHEVM applications, these headers should be configured at the server level:
  // - Cross-Origin-Opener-Policy: same-origin
  // - Cross-Origin-Embedder-Policy: require-corp
  // - Content-Type: application/wasm (for .wasm files)
};

export default nextConfig;

// Next.js configuration optimized


