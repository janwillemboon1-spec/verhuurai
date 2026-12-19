import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "25mb" },
    serverComponentsExternalPackages: ["sharp"],
  },
  async redirects() {
    return [
      {
        source: "/review-monitor/:path*",
        destination: "/host-performance/:path*",
        permanent: true,
      },
      // Het dashboard is het ledenoverzicht. /community blijft alleen bestaan om een tool te starten (?tool=lo|hp|foto).
      {
        source: "/community",
        missing: [{ type: "query", key: "tool" }],
        destination: "/dashboard",
        permanent: false,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
