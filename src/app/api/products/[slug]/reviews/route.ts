import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isOrderInactive } from "@/lib/commerce";
import { getCurrentUser } from "@/server/auth";
import { mutateStore } from "@/server/db";
import { enforceRateLimit } from "@/server/security";
import type { Review } from "@/server/types";

export const runtime = "nodejs";

const ReviewInputSchema = z.object({
  authorName: z.string().min(2, "Please enter your name.").max(60),
  location: z.string().max(60).optional().default("Sri Lanka"),
  rating: z.number().int().min(1).max(5),
  title: z.string().min(3, "Please add a short headline.").max(100),
  comment: z.string().min(8, "Please write a few words about the bedding.").max(1000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const rateLimited = enforceRateLimit(req, {
    bucket: "reviews-create",
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  const { slug } = await context.params;
  const user = await getCurrentUser();

  try {
    const body = await req.json();
    const parsed = ReviewInputSchema.parse(body);

    const result = await mutateStore((store) => {
      const product = store.products.find((p) => p.slug === slug);
      if (!product) return null;

      const hasVerifiedPurchase = Boolean(
        user &&
          store.orders.some(
            (o) =>
              !isOrderInactive(o.status) &&
              (o.userId === user.id ||
                o.shippingAddress.email.toLowerCase() ===
                  user.email.toLowerCase()) &&
              o.items.some(
                (i) =>
                  i.productId === product.id || i.productSlug === product.slug
              )
          )
      );

      const review: Review = {
        id: `rev-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
        productId: product.id,
        productSlug: product.slug,
        authorName: parsed.authorName.trim(),
        location: parsed.location.trim() || "Sri Lanka",
        rating: parsed.rating,
        title: parsed.title.trim(),
        comment: parsed.comment.trim(),
        verifiedPurchase: hasVerifiedPurchase,
        createdAt: new Date().toISOString(),
      };

      store.reviews.unshift(review);

      const prodReviews = store.reviews.filter(
        (r) => r.productId === product.id
      );
      const sum = prodReviews.reduce((acc, r) => acc + r.rating, 0);
      product.reviewCount = prodReviews.length;
      product.rating = Number((sum / prodReviews.length).toFixed(1));

      return { review, rating: product.rating, reviewCount: product.reviewCount };
    });

    if (!result) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Invalid review submission." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Unable to submit review." },
      { status: 500 }
    );
  }
}
