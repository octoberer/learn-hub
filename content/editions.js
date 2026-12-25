// The initial directory listed all dated articles under Recent, including the
// community batch. Keep that original selection frozen when adding new weeks.
const firstCommunity = [
  "web-domain", "xhr-progress", "mower-prototype", "worker-pool", "relational-map",
  "js-callback", "gps-rover", "concurrent-claim", "promise-order", "handler-retention",
  "shared-native", "api-sequence", "loop-visual", "live-feed", "replica-consistency",
  "service-boundary", "db-plan", "paging-interaction", "browser-paint", "scale-cost",
];

// Add each Monday's two selections by source ID, newest week first.
export const editions = [
  {
    week: "2026-12-21",
    recent: [
      "course-crew",
      "rough-cost", "night-fleet", "turf-window", "ifa-mowers", "mower-rtk",
      "rmf-reservation", "shared-slam", "nav-preemption", "robot-benchmark", "remote-fleet",
      "offline-alert", "delivery-receipt", "overseas-mqtt", "group-scheduling", "slow-log",
      "request-trace", "android-gc", "android-memory", "android-trace", "network-payload",
      "heap-retention", "soft-navigation", "scroll-sync", "scenario-replay", "inference-budget",
      "offroad-stop", "simulation-choice", "ai-storage-review", "agent-handoff", "agent-evaluation",
      ...firstCommunity,
    ],
    community: firstCommunity,
  },
];
