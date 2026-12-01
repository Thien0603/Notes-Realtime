import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  NOTE_LOCK_JWT_SECRET: z.string().min(16).optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z
    .string()
    .optional()
    .default("QuietDesk <onboarding@resend.dev>"),
});

export interface PublicEnv {
  NEXT_PUBLIC_APP_URL: string;
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
}

export interface ServerEnv extends PublicEnv {
  SUPABASE_SERVICE_ROLE_KEY?: string;
  NOTE_LOCK_JWT_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM: string;
}

function normalizeOptionalString(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getPublicEnv(
  source?: Record<string, string | undefined>,
): PublicEnv {
  // Phai truy cap truc tiep process.env.NEXT_PUBLIC_* de Webpack/Next.js inline vao bundle trinh duyet
  const rawAppUrl = source
    ? source.NEXT_PUBLIC_APP_URL
    : process.env.NEXT_PUBLIC_APP_URL;
  const rawSupabaseUrl = source
    ? source.NEXT_PUBLIC_SUPABASE_URL
    : process.env.NEXT_PUBLIC_SUPABASE_URL;
  const rawSupabaseAnonKey = source
    ? source.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL: normalizeOptionalString(rawAppUrl) ?? "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: normalizeOptionalString(rawSupabaseUrl),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: normalizeOptionalString(rawSupabaseAnonKey),
  });

  if (!parsed.success) {
    throw new Error(
      `Thiếu cấu hình Supabase công khai (.env.local): ${parsed.error.issues
        .map((issue) => issue.path.join("."))
        .join(", ")}`,
    );
  }

  return parsed.data;
}

export function getServerEnv(
  source: Record<string, string | undefined> = process.env,
): ServerEnv {
  const pub = getPublicEnv(source);
  const parsedServer = serverEnvSchema.parse({
    SUPABASE_SERVICE_ROLE_KEY: normalizeOptionalString(
      source.SUPABASE_SERVICE_ROLE_KEY,
    ),
    NOTE_LOCK_JWT_SECRET: normalizeOptionalString(source.NOTE_LOCK_JWT_SECRET),
    RESEND_API_KEY: normalizeOptionalString(source.RESEND_API_KEY),
    EMAIL_FROM: normalizeOptionalString(source.EMAIL_FROM),
  });

  return {
    ...pub,
    ...parsedServer,
  };
}

/**
 * Kiem tra tinh nang gui email qua Resend co duoc bat hay khong.
 * Neu chua cau hinh RESEND_API_KEY, he thong se bo qua gui mail tuy chon ma khong bao loi.
 */
export function isResendConfigured(
  source: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(normalizeOptionalString(source.RESEND_API_KEY));
}

export function isSupabaseConfigured(
  source?: Record<string, string | undefined>,
): boolean {
  const rawUrl = source
    ? source.NEXT_PUBLIC_SUPABASE_URL
    : process.env.NEXT_PUBLIC_SUPABASE_URL;
  const rawAnonKey = source
    ? source.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return Boolean(
    normalizeOptionalString(rawUrl) && normalizeOptionalString(rawAnonKey),
  );
}
