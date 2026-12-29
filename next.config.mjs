export default {
  agentRules: false,
  outputFileTracingRoot: process.cwd(),
  experimental: { cpus: 2 },
  poweredByHeader: false,
  serverExternalPackages: ["postgres"],
  async redirects() {
    // Retire the old showcase without copying personal credentials or local data.
    const legacy = "pharmaconnect-demo.vercel.app";
    const origin = "https://pharmaconnect-bkm.vercel.app";
    return [
      ["/", "/"],
      ["/login", "/login"],
      ["/demo/:path*", "/login"],
      ["/store/sample-pharmacy", "/templates"],
      ["/templates", "/templates"],
    ].map(([source, dest]) => ({
      source,
      has: [{ type: "host", value: legacy.replaceAll(".", "[.]") }],
      destination: origin + dest,
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
