import type { NextConfig } from "next";
import { validatePublicSupabaseConfig } from './lib/supabase-config';

validatePublicSupabaseConfig();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  /**
   * Apply shared browser protections to all routes.
   * The header policy leaves Monaco workers, Sandpack frames, and SQL WebAssembly available.
   * Verify those integrations in a deployed browser before tightening the content security policy.
   */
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
