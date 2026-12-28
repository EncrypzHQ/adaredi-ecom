import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mutateStore, readStore } from "@/server/db";
import { createMintpayPurchase } from "@/server/mintpay";
import { syncStockForStatusTransition } from "@/server/order-stock";
import {
  enforceRateLimit,
  getClientIp,
  resolveSafeAppOrigin,
} from "@/server/security";

export const runtime = "nodejs";

const CheckoutInitSchema = z.object({
  orderNumber: z.string().min(4).max(100),
  email: z.string().email().max(254),
});

async function markOrderFailedAndRestoreStock(
  orderNumber: string,
  reason: string
): Promise<void> {
  await mutateStore((s) => {
    const target = s.orders.find((o) => o.orderNumber === orderNumber);
    if (!target || target.status !== "pending") return;
    syncStockForStatusTransition(s, target, target.status, "failed");
    target.status = "failed";
    target.trackingNote = reason;
    target.updatedAt = new Date().toISOString();
  });
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, {
    bucket: "mintpay-checkout",
    limit: 25,
    windowMs: 5 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let targetOrderNumber: string | null = null;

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

    targetOrderNumber = order.orderNumber;

    const appOrigin = resolveSafeAppOrigin(req);
    const clientIp = getClientIp(req);

    const session = await createMintpayPurchase({
      order,
      appOrigin,
      clientIp,
    });

    if (session.mode === "hosted") {
      await mutateStore((s) => {
        const target = s.orders.find((o) => o.orderNumber === order.orderNumber);
        if (target) {
          target.paymentReference = session.purchaseId;
          target.updatedAt = new Date().toISOString();
        }
      });
      return NextResponse.json(session);
    }

    // Credentials are not configured on the server: release reserved stock cleanly
    await markOrderFailedAndRestoreStock(
      order.orderNumber,
      "Mintpay checkout could not start because Mintpay credentials are not configured."
    );
    return NextResponse.json(session);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid Mintpay checkout request.", issues: err.issues },
        { status: 400 }
      );
    }
    const msg =
      err instanceof Error
        ? err.message
        : "Unable to initialize Mintpay checkout session.";
    if (targetOrderNumber) {
      await markOrderFailedAndRestoreStock(
        targetOrderNumber,
        `Mintpay session initialization failed: ${msg}`
      );
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
