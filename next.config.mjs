import { domainRedirects } from "./lib/origins.js";

const config = {
  poweredByHeader: false,
  async redirects() {
    const existing = [
      ["/log", "/saved"],
      ["/map", "/"],
      ["/network/:id", "/sources/:id"],
      ["/network", "/"],
      ["/quests/:path*", "/"],
      ["/worlds/:path*", "/"],
      ["/fleet/:stage", "/fleet"],
      ["/atlas/:slug(industry|computing|iot|embedded|geometry|perception|robotics|vision|architecture|scheduling|distributed|simulation)", "/:slug"],
      ["/atlas/foundations", "/foundations"],
      ["/atlas/dispatch", "/scheduling"],
      ["/atlas/offline", "/android"],
      ["/atlas/:path*", "/"],
    ].map(([source, destination]) => ({ source, destination, permanent: false }));
    return [...domainRedirects(), ...existing];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'" },
      ],
    }];
  },
};

export default config;
