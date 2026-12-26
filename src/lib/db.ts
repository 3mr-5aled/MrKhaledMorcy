import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

// Cache singleton across both development HMR and serverless route bundles
// so auth and admin routes reuse the same warm PostgreSQL connection pool.
globalForPrisma.prisma = db;
