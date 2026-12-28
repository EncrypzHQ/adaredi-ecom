import crypto from "node:crypto";

const ITERATIONS = 100_000;
const KEYLEN = 64;
const DIGEST = "sha512";

declare global {
  // eslint-disable-next-line no-var
  var __adarediEphemeralSessionSecret: string | undefined;
  // eslint-disable-next-line no-var
  var __adarediWarnedSessionSecret: boolean | undefined;
}

export function hashPassword(
  password: string,
  existingSalt?: string
): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(password, salt, ITERATIONS, KEYLEN, DIGEST)
    .toString("hex");
  return { hash, salt };
}

const DUMMY_SALT = "0123456789abcdef0123456789abcdef";
const DUMMY_HASH = crypto
  .pbkdf2Sync("dummy-constant-time-password", DUMMY_SALT, ITERATIONS, KEYLEN, DIGEST)
  .toString("hex");

/**
 * Performs a dummy PBKDF2 verification when an email is not found so login
 * response times do not leak whether an email address is registered.
 */
export function verifyDummyPassword(password: string): void {
  verifyPassword(password, DUMMY_HASH, DUMMY_SALT);
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getSecret(): string {
  const configured = (process.env.SESSION_SECRET || "").trim();
  if (configured.length >= 32) {
    return configured;
  }

  if (!globalThis.__adarediEphemeralSessionSecret) {
    globalThis.__adarediEphemeralSessionSecret = crypto
      .randomBytes(32)
      .toString("hex");
    if (!process.env.ADAREDI_DB_PATH && !globalThis.__adarediWarnedSessionSecret) {
      globalThis.__adarediWarnedSessionSecret = true;
      console.warn(
        "[Adaredi Security] SESSION_SECRET is missing or shorter than 32 characters. Using an ephemeral random key for this process; set a strong SESSION_SECRET in .env.local so sessions persist across restarts."
      );
    }
  }
  return globalThis.__adarediEphemeralSessionSecret;
}

export interface SessionPayload {
  userId: string;
  role: "customer" | "admin";
  exp: number;
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
