import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { mutateStore } from "@/server/db";
import { enforceSameOrigin } from "@/server/security";

export const runtime = "nodejs";

const UpdatePromoSchema = z.object({
  description: z.string().trim().min(2).max(250).optional(),
  discountType: z.enum(["percentage", "fixed", "freeship"]).optional(),
  value: z.number().int().min(0).max(100_000).optional(),
  minSubtotal: z.number().int().min(0).max(1_000_000).optional(),
  active: z.boolean().optional(),
});

class PromoValidationError extends Error {}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { code } = await context.params;
  const target = decodeURIComponent(code).trim().toUpperCase();

  try {
    const body = await req.json();
    const parsed = UpdatePromoSchema.parse(body);

    const updated = await mutateStore((store) => {
      const promo = store.promoCodes.find(
        (p) => p.code.toUpperCase() === target
      );
      if (!promo) return null;

      const nextType = parsed.discountType ?? promo.discountType;
      const nextValue =
        nextType === "freeship" ? 0 : (parsed.value ?? promo.value);

      if (nextType === "percentage" && (nextValue < 1 || nextValue > 90)) {
        throw new PromoValidationError(
          "Percentage discounts must be between 1% and 90%."
        );
      }
      if (nextType === "fixed" && nextValue < 50) {
        throw new PromoValidationError(
          "Fixed discounts must be at least Rs. 50."
        );
      }

      if (parsed.description !== undefined) promo.description = parsed.description;
      promo.discountType = nextType;
      promo.value = nextValue;
      if (parsed.minSubtotal !== undefined) promo.minSubtotal = parsed.minSubtotal;
      if (parsed.active !== undefined) promo.active = parsed.active;

      return promo;
    });

    if (!updated) {
      return NextResponse.json({ error: "Promo code not found." }, { status: 404 });
    }
    return NextResponse.json({ promoCode: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Invalid promo update." },
        { status: 400 }
      );
    }
    if (err instanceof PromoValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to update promo code." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { code } = await context.params;
  const target = decodeURIComponent(code).trim().toUpperCase();

  const removed = await mutateStore((store) => {
    const idx = store.promoCodes.findIndex(
      (p) => p.code.toUpperCase() === target
    );
    if (idx === -1) return false;
    store.promoCodes.splice(idx, 1);
    return true;
  });

  if (!removed) {
    return NextResponse.json({ error: "Promo code not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, code: target });
}
