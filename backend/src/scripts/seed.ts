/** Seeds the demo account into MONGO_URI (e.g. Atlas): `npm run seed`. */
import { connectDB, disconnectDB } from "../config/db.js";
import { seedDemoData } from "../services/seed.js";

await connectDB();
await seedDemoData();
await disconnectDB();
console.log("Seed complete.");
