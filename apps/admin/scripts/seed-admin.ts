import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config();

import bcrypt from "bcryptjs";
import { connectDB, Admin } from "@gearsprint/shared/models";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("❌ MONGODB_URI is not set in .env");
    process.exit(1);
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.error("❌ Set ADMIN_EMAIL and ADMIN_PASSWORD before seeding the administrator.");
    process.exit(1);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("❌ ADMIN_EMAIL must be a valid email address.");
    process.exit(1);
  }
  if (password.length < 16) {
    console.error("❌ ADMIN_PASSWORD must contain at least 16 characters.");
    process.exit(1);
  }

  console.log(`Connecting to MongoDB...`);
  await connectDB(uri);

  console.log("Seeding the configured super administrator...");
  const passwordHash = await bcrypt.hash(password, 12);

  await Admin.updateOne(
    { email: email.toLowerCase() },
    {
      $set: {
        email: email.toLowerCase(),
        passwordHash,
        name: "Events Superadmin",
        role: "superadmin",
        permission: "write",
        status: "active",
      },
    },
    { upsert: true },
  );

  console.log(`✅ Super admin user successfully seeded!`);
  console.log(`   Email:    ${email}`);
  console.log(`   Password: (kept in your .env — not printed here for safety)`);
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});
