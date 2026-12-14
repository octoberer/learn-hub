import { createHandler, parseOrigin } from "../app.mjs";

const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const deployment = process.env.VERCEL_URL;
const vercelHost = production || deployment;
const origin = process.env.ARCHIPELAGO_ORIGIN?.trim() || (vercelHost && `https://${vercelHost}`);
const entry = origin ? parseOrigin(origin) : undefined;
const aliases = [production, deployment, process.env.VERCEL_BRANCH_URL].filter(Boolean);

export default createHandler({ entry, aliases, hosted: true });
