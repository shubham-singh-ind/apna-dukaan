import { z } from "zod";

// Validate environment variables once at import time so misconfiguration
// fails fast rather than at first use.
const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default("7d"),

  // Absolute path where shop photos are stored (default: <app root>/uploads).
  UPLOAD_DIR: z.string().optional(),

  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
});

export const env = envSchema.parse(process.env);
