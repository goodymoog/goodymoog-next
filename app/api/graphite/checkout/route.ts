import { trustedOrigin, isJson, smallJson, rateLimit } from "../../../../lib/request-guard";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: object, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function launchConfig() {
  // One explicit launch setting. No inferred dates, destination list or shipping charges.
  try {
    const value = JSON.parse(process.env.GRAPHITE_PREORDER_CONFIG ?? "");
    const countries: string[] = value.countries;
    if (
      !Array.isArray(countries) ||
      countries.length < 1 ||
      countries.length > 250 ||
      countries.some((c) => typeof c !== "string" || !/^[A-Z]{2}$/.test(c))
    )
      return null;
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
  const { requestId } = parsed.value;
  if (
    typeof requestId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)
  )
    return json({ error: "Invalid request." }, 400);
  const config = launchConfig();
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!config || !key) return json({ error: "Checkout unavailable." }, 503);

  const form = new URLSearchParams({
    mode: "payment",
    "payment_method_types[0]": "card",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": "7900",
    "line_items[0][price_data][product_data][name]": "Goodymoog Graphite — Pre-order",
    "line_items[0][price_data][product_data][description]":
      "Includes Warp Drive. This is a pre-order, not ready-to-ship stock.",
    "custom_text[submit][message]": config.terms,
    "shipping_options[0][shipping_rate_data][type]": "fixed_amount",
    "shipping_options[0][shipping_rate_data][fixed_amount][amount]": String(config.shippingCents),
    "shipping_options[0][shipping_rate_data][fixed_amount][currency]": "usd",
    "shipping_options[0][shipping_rate_data][display_name]":
      config.shippingCents === 0 ? "Shipping included" : "Shipping",
    "automatic_tax[enabled]": String(config.automaticTax),
    "metadata[purpose]": "goodymoog_graphite_preorder",
    "payment_intent_data[metadata][purpose]": "goodymoog_graphite_preorder",
    "metadata[version]": "graphite_v1",
    success_url: `${origin}/goods?graphite=checkout-complete`,
    cancel_url: `${origin}/goods`,
  });
  config.countries.forEach((country, i) =>
    form.set(`shipping_address_collection[allowed_countries][${i}]`, country),
  );
  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": `goodymoog-graphite-${requestId}`,
      },
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return json({ error: "Checkout unavailable." }, 503);
    const value = await response.json();
    if (typeof value.url !== "string") return json({ error: "Checkout unavailable." }, 503);
    const url = new URL(value.url);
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
