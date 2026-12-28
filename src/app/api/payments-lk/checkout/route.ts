import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mutateStore, readStore } from "@/server/db";
import { createPaymentsLkCheckout } from "@/server/payments-lk";
import { enforceRateLimit, resolveSafeAppOrigin } from "@/server/security";

export const runtime = "nodejs";

const CheckoutInitSchema = z.object({
  orderNumber: z.string().min(4).max(100),
  email: z.string().email().max(254),
});

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, {
    bucket: "payments-lk-checkout",
    limit: 25,
    windowMs: 5 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  try {
    const body = await req.json();
    const parsed = CheckoutInitSchema.parse(body);

    const store = await readStore();
    const order = store.orders.find(
      (o) =>
        o.orderNumber.toUpperCase() === parsed.orderNumber.trim().toUpperCase() &&
        o.shippingAddress.email.toLowerCase() === parsed.email.trim().toLowerCase()
    );

    if (!order) {
      return NextResponse.json(
        { error: "Matching order not found." },
        { status: 404 }
      );
    }

    const appOrigin = resolveSafeAppOrigin(req);

    const session = await createPaymentsLkCheckout({
      order,
      appOrigin,
    });

    if (session.mode === "hosted") {
      await mutateStore((s) => {
        const target = s.orders.find((o) => o.orderNumber === order.orderNumber);
        if (target) {
          target.paymentReference = session.checkoutId;
          target.updatedAt = new Date().toISOString();
        }
      });
    }

    return NextResponse.json(session);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid Payments.lk checkout request.", issues: err.issues },
        { status: 400 }
      );
    }
    const msg =
      err instanceof Error
        ? err.message
        : "Unable to initialize Payments.lk checkout session.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
