import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";

const app = createApp();

async function main() {
  try {
    await prisma.$connect();
    console.log("Database connected");
  } catch (err) {
    console.error("Database connection failed. Check DATABASE_URL in .env", err);
  }
  app.listen(env.port, () => {
    console.log(`Digital Khata API listening on http://localhost:${env.port}`);
  });
}

main();
