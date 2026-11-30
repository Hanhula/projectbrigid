/** @type {import('next').NextConfig} */
const path = require("path");

const isDevelopment = process.env.NODE_ENV !== "production";

// The browser only ever talks to this origin - WorldAnvil traffic is proxied
// through /api - so the policy can stay tight. 'unsafe-inline' is required for
// Next.js hydration scripts and the inline styles react-bootstrap emits.
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${isDevelopment ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

if (!isDevelopment) {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  });
}

const nextConfig = {
  reactStrictMode: true,
  sassOptions: {
    loadPaths: ["./node_modules/bootstrap/scss/", "./src/styles/"],
    quietDeps: true,
  },

  // Note: there is deliberately no CORS block for /api. The API routes are
  // authenticated with an HttpOnly session cookie and are only ever called by
  // this app, so the previous "Access-Control-Allow-Origin: *" together with
  // "Access-Control-Allow-Credentials: true" was both invalid and unnecessary.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },

  webpack(config) {
    config.module.rules.forEach((rule) => {
      const { oneOf } = rule;
      if (oneOf) {
        oneOf.forEach((one) => {
          if (!`${one.issuer?.and}`.includes("_app")) return;
          one.issuer.and = [path.resolve(__dirname)];
        });
      }
    });
    return config;
  },
};

module.exports = nextConfig;
