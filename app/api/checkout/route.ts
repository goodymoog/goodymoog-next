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

function siteOrigin(request: Request) {
  const url = new URL(request.url);
  const hosts = [
    "goodymoog.com", "www.goodymoog.com", "goodymoog-next.vercel.app",
    process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  const local = process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local && (url.protocol !== "https:" || !hosts.includes(url.host))) return null;
  if (request.headers.get("origin") !== url.origin ||
      request.headers.get("sec-fetch-site") === "cross-site") return null;
  return url.origin;
}

export async function POST(request: Request) {
  const origin = siteOrigin(request);
  if (!origin) return json({ error: "Invalid request." }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return json({ error: "Expected JSON." }, 415);
  if (Number(request.headers.get("content-length")) > 1024)
    return json({ error: "Request too large." }, 413);

  let price: string | undefined;
  try {
    const raw = await request.text();
    if (raw.length > 1024) return json({ error: "Request too large." }, 413);
    const itemId = JSON.parse(raw)?.itemId;
    if (typeof itemId === "string") price = prices.get(itemId);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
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
    if (url.protocol !== "https:" || url.host !== "checkout.stripe.com" ||
        url.pathname === "/" || url.username || url.password) return json({ error: "Checkout unavailable." }, 503);
    return json({ url: url.href });
  } catch {
    return json({ error: "Checkout unavailable." }, 503);
  }
}
