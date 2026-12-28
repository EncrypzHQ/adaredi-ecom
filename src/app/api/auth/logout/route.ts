import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/server/auth";
import { enforceSameOrigin } from "@/server/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
