import { createHash } from "node:crypto";
import { RUNTIME_MODE } from "./config";

function clean(value: string | undefined): string {
  return (value || "").trim();
}

export const serverEnv = {
  appUrl: clean(process.env.NEXT_PUBLIC_APP_URL) || "http://localhost:3000",
  supabaseUrl: clean(process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  serviceRoleKey: clean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  openaiKey: clean(process.env.OPENAI_API_KEY),
  openaiModel: clean(process.env.OPENAI_MODEL) || "gpt-4.1-mini",
  apolloKey: clean(process.env.APOLLO_API_KEY),
  googleClientId: clean(process.env.GOOGLE_CLIENT_ID),
  googleClientSecret: clean(process.env.GOOGLE_CLIENT_SECRET),
  googleRedirectUri: clean(process.env.GOOGLE_REDIRECT_URI) || `${clean(process.env.NEXT_PUBLIC_APP_URL) || "http://localhost:3000"}/api/integrations/google/callback`,
  cronSecret: clean(process.env.CRON_SECRET),
  gmailPubsubTopic: clean(process.env.GMAIL_PUBSUB_TOPIC),
};

function deriveKey(secret: string): Buffer {
  const source = clean(secret) || `${RUNTIME_MODE}-connector-local-development-key`;
  return createHash("sha256").update(source).digest();
}

const tokenKey = deriveKey(process.env.TOKEN_ENCRYPTION_KEY || "");
const localJwtKey = deriveKey(process.env.LOCAL_JWT_SECRET || "connector-local-session-secret");

export function getTokenEncryptionKey(): Buffer {
  return tokenKey;
}

export function getLocalJwtKey(): Uint8Array {
  return new Uint8Array(localJwtKey);
}
