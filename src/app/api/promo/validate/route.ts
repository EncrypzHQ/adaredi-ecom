import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore } from "@/server/db";
import { evaluatePromoCode } from "@/server/promo";
import { enforceRateLimit } from "@/server/security";

export const runtime = "nodejs";

const PromoRequestSchema = z.object({
  code: z.string().min(1).max(60),
  subtotal: z.number().min(0).max(10_000_000),
});

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, {
    bucket: "promo-validate",
    limit: 20,
    windowMs: 5 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  try {
    const body = await req.json();
    const { code, subtotal } = PromoRequestSchema.parse(body);
    const store = await readStore();
    const evaluation = evaluatePromoCode(store.promoCodes, code, subtotal);

    return NextResponse.json(evaluation, {
      status: evaluation.valid ? 200 : 400,
    });
  } catch {
    return NextResponse.json(
      {
        valid: false,
        code: "",
        discountAmount: 0,
        freeShipping: false,
        message: "Invalid promo request.",
      },
      { status: 400 }
    );
  }
}
