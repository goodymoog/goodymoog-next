export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: object, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function originFor(request: Request) {
  const url = new URL(request.url);
  const hosts = new Set([
    "goodymoog.com", "www.goodymoog.com", "goodymoog-next.vercel.app",
    process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]);
  const local = process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const trusted = local || (url.protocol === "https:" && hosts.has(url.host));
  const origin = request.headers.get("origin");
  if (!trusted || (origin && origin !== url.origin) ||
    request.headers.get("sec-fetch-site") === "cross-site") return null;
  return url.origin;
}

function launchConfig() {
  // One explicit launch setting. No inferred dates, destination list or shipping charges.
  try {
    const value = JSON.parse(process.env.GRAPHITE_PREORDER_CONFIG ?? "");
    const countries: string[] = value.countries;
    if (!Array.isArray(countries) || countries.length < 1 ||
      countries.length > 250 || countries.some(c => typeof c !== "string" || !/^[A-Z]{2}$/.test(c))) return null;
    const shippingCents = value.shippingCents;
    if (!Number.isSafeInteger(shippingCents) || shippingCents < 0 || shippingCents > 25000) return null;
    const terms = typeof value.terms === "string" ? value.terms.trim() : "";
    if (terms.length < 10 || terms.length > 1000) return null;
    if (typeof value.automaticTax !== "boolean") return null;
    return { countries: [...new Set(countries)], shippingCents, terms, automaticTax: value.automaticTax };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const origin = originFor(request);
  if (!origin) return json({ error: "Invalid request." }, 403);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json({ error: "Invalid request." }, 415);
  let requestId: string;
  try {
    const raw = await request.text();
    if (raw.length > 1024) return json({ error: "Request too large." }, 413);
    const value = JSON.parse(raw);
    if (!value || typeof value.requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.requestId))
      return json({ error: "Invalid request." }, 400);
    requestId = value.requestId;
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const config = launchConfig();
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!config || !key) return json({ error: "Checkout unavailable." }, 503);

  const form = new URLSearchParams({
    mode: "payment",
    "payment_method_types[0]": "card",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": "24900",
    "line_items[0][price_data][product_data][name]": "Goodymoog Graphite — Pre-order",
    "line_items[0][price_data][product_data][description]": "Includes Warp Drive. This is a pre-order, not ready-to-ship stock.",
    "custom_text[submit][message]": config.terms,
    "shipping_options[0][shipping_rate_data][type]": "fixed_amount",
    "shipping_options[0][shipping_rate_data][fixed_amount][amount]": String(config.shippingCents),
    "shipping_options[0][shipping_rate_data][fixed_amount][currency]": "usd",
    "shipping_options[0][shipping_rate_data][display_name]": config.shippingCents === 0 ? "Shipping included" : "Shipping",
    "automatic_tax[enabled]": String(config.automaticTax),
    "metadata[purpose]": "goodymoog_graphite_preorder",
    "payment_intent_data[metadata][purpose]": "goodymoog_graphite_preorder",
    "metadata[version]": "graphite_v1",
    success_url: `${origin}/goods?graphite=checkout-complete`,
    cancel_url: `${origin}/goods`,
  });
  config.countries.forEach((country, i) => form.set(`shipping_address_collection[allowed_countries][${i}]`, country));
  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `goodymoog-graphite-${requestId}` },
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return json({ error: "Checkout unavailable." }, 503);
    const value = await response.json();
    if (typeof value.url !== "string") return json({ error: "Checkout unavailable." }, 503);
    const url = new URL(value.url);
    if (url.origin !== "https://checkout.stripe.com" || url.pathname === "/" || url.username || url.password)
      return json({ error: "Checkout unavailable." }, 503);
    return json({ url: url.href });
  } catch {
    return json({ error: "Checkout unavailable." }, 503);
  }
}
