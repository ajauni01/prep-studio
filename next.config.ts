import type { NextConfig } from "next";
import { validatePublicSupabaseConfig } from './lib/supabase-config';

validatePublicSupabaseConfig();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Compatible with Monaco workers, Sandpack's isolated frames and SQL wasm.
  // Tighten CSP after a deployed browser test; a guessed CSP breaks the IDE.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    }];
  },
};
export default nextConfig;
