import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only Next.js badge, out of the way of the AI chat button (bottom left).
  devIndicators: { position: "bottom-right" },
  // No resizing (as before); a loader sends uploaded images through the media CDN.
  images: {
    loader: "custom",
    loaderFile: "./lib/imageLoader.ts",
  },

  // One address for the site: send www.collabrr.io to collabrr.io, keeping
  // the path and query, with a permanent redirect search engines follow.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.collabrr.io" }],
        destination: "https://collabrr.io/:path*",
        permanent: true,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/nest-api/:path*",
        destination: `${process.env.NEST_API_ORIGIN || "https://dn2h1x2q2afc3.cloudfront.net"}/:path*`,
      },
    ];
  },
};

export default nextConfig;
