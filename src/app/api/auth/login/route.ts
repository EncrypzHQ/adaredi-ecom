import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie, toPublicUser } from "@/server/auth";
import { verifyDummyPassword, verifyPassword } from "@/server/crypto";
import { readStore } from "@/server/db";
import { enforceRateLimit, enforceSameOrigin } from "@/server/security";

export const runtime = "nodejs";

const LoginSchema = z.object({
  email: z.string().email("Please enter a valid email address.").max(254),
  password: z.string().min(1, "Please enter your password.").max(200),
});

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const ipLimited = enforceRateLimit(req, {
    bucket: "auth-login-ip",
    limit: 12,
    windowMs: 15 * 60 * 1000,
  });
  if (ipLimited) return ipLimited;

  try {
    const body = await req.json();
    const { email, password } = LoginSchema.parse(body);
    const normalizedEmail = email.trim().toLowerCase();

    const accountLimited = enforceRateLimit(req, {
      bucket: "auth-login-acct",
      limit: 8,
      windowMs: 15 * 60 * 1000,
      keySuffix: normalizedEmail,
    });
    if (accountLimited) return accountLimited;

    const store = await readStore();
    const user = store.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    if (!user) {
      verifyDummyPassword(password);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ user: toPublicUser(user) });
    attachSessionCookie(res, user, req);
    return res;
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Invalid login input." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
