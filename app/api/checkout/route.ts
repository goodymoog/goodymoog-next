import { trustedOrigin, isJson, smallJson, rateLimit } from "../../../lib/request-guard";
import Stripe from "stripe";

export const runtime = "nodejs";

const prices = new Map([
  ["warp-drive-cd", "price_1T43muGgY4LU9is8VB2EF95m"],
  ["sickwiththeflow-cd", "price_1T43n8GgY4LU9is8uY455XZw"],
  ["new-mexico-cd", "price_1T43nKGgY4LU9is8QNCvlfvJ"],
  ["poster", "price_1T43naGgY4LU9is8emkDh0Th"],
]);

function json(data: { url: string } | { error: string }, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function POST(request: Request) {
  const origin = trustedOrigin(request);
  if (!origin) return json({ error: "Invalid request." }, 403);
  if (!isJson(request)) return json({ error: "Expected JSON." }, 415);
  const parsed = await smallJson(request, 1024);
  if (parsed.status !== 200)
    return json(
      { error: parsed.status === 413 ? "Request too large." : "Invalid request." },
      parsed.status,
    );
  const blocked = await rateLimit(request, "checkout");
  if (blocked) return blocked;
  const { itemId } = parsed.value;
  const price = typeof itemId === "string" ? prices.get(itemId) : undefined;
  if (!price) return json({ error: "Invalid item." }, 400);

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) return json({ error: "Checkout unavailable." }, 503);
  try {
    const stripe = new Stripe(secretKey, { timeout: 15000, maxNetworkRetries: 0 });
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price, quantity: 1 }],
      success_url: `${origin}/goods?success=1`,
      cancel_url: `${origin}/goods?canceled=1`,
    });
    if (!session.url) return json({ error: "Checkout unavailable." }, 503);
    const url = new URL(session.url);
    if (
      url.protocol !== "https:" ||
      url.host !== "checkout.stripe.com" ||
      url.pathname === "/" ||
      url.username ||
      url.password
    )
      return json({ error: "Checkout unavailable." }, 503);
    return json({ url: url.href });
  } catch {
    return json({ error: "Checkout unavailable." }, 503);
  }
}
