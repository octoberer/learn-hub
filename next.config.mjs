const config = {
  poweredByHeader: false,
  async redirects() {
    return [
      ["/log", "/saved"],
      ["/map", "/"],
      ["/quests/:path*", "/"],
      ["/worlds/:path*", "/"],
      ["/fleet/:stage", "/fleet"],
      ["/atlas/:slug(industry|architecture|scheduling|distributed|simulation|dispatch)", "/fleet"],
      ["/atlas/:slug(geometry|perception|robotics|vision)", "/laser"],
      ["/atlas/:slug(computing|iot|embedded|offline)", "/rtk"],
      ["/atlas/:path*", "/"],
    ].map(([source, destination]) => ({ source, destination, permanent: false }));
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
