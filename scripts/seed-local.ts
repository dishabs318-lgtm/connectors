import { ensureLocalSeed, DEMO_EMAIL, DEMO_PASSWORD } from "../src/lib/local/seed";

ensureLocalSeed();
console.log(`Connector local development seed ready.\nSign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
