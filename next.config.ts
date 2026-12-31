import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  turbopack: {
    root: __dirname,
  },
  // Hide the bottom-left Next.js badge in `next dev`. Errors still overlay.
  devIndicators: false,
  async redirects() {
    return [
      {
        // Host-only: www.ivsnews.com and other hosts keep serving normally.
        // Query strings (including UTM params) are passed through by Next.js.
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "subscribe.ivsnews.com",
          },
        ],
        destination: "https://www.ivsnews.com/subscribe",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
