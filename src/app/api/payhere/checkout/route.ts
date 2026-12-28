import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore } from "@/server/db";
import {
  buildPayHereCheckoutSession,
  getPayHereConfig,
} from "@/server/payhere";
import { enforceRateLimit, resolveSafeAppOrigin } from "@/server/security";

export const runtime = "nodejs";

const CheckoutInitSchema = z.object({
  orderNumber: z.string().min(4).max(100),
  email: z.string().email().max(254),
});

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, {
    bucket: "payhere-checkout",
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

    const cfg = getPayHereConfig();
    const appOrigin = resolveSafeAppOrigin(req);

    const session = buildPayHereCheckoutSession(order, appOrigin);

    if (!session) {
      return NextResponse.json({
        mode: "pending_merchant_credentials",
        env: cfg.env,
        hasOAuthCredentials: cfg.hasOAuthCredentials,
        hasMerchantCredentials: false,
        orderNumber: order.orderNumber,
        message:
          "PayHere Merchant API (OAuth) is configured. Add PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET in .env.local to enable automatic PayHere hosted checkout redirect.",
      });
    }

    return NextResponse.json({
      mode: "hosted",
      env: session.env,
      actionUrl: session.actionUrl,
      fields: session.fields,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid PayHere checkout request.", issues: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Unable to initialize PayHere checkout session." },
      { status: 500 }
    );
  }
}
