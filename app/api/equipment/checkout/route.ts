import { equipment } from "../../../music/equipment/equipment";
import { validAmount, minimumPaidCents, maximumCents } from "../../../music/equipment/payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
function json(data: object, status = 200) {
  return Response.json(data, { status, headers });
}
function siteOrigin(request: Request): string | null {
  const url = new URL(request.url);
  const domains = new Set(["goodymoog.com", "www.goodymoog.com", "goodymoog-next.vercel.app",
    process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]);
  const local = process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const supplied = request.headers.get("origin");
  const trusted = local || (url.protocol === "https:" && domains.has(url.host));
  if (!trusted || (supplied && supplied !== url.origin) ||
      request.headers.get("sec-fetch-site") === "cross-site") return null;
  return url.origin;
}

async function stripe(path: string, form?: URLSearchParams, idempotency?: string) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Equipment payments are not configured");
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: form ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      ...(form ? {"Content-Type": "application/x-www-form-urlencoded"} : {}),
      ...(idempotency ? {"Idempotency-Key": idempotency} : {}),
    },
    ...(form ? { body: form.toString() } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  // Never expose upstream payment errors or credentials to the browser.
  if (!res.ok) throw new Error(`Stripe checkout failed (${res.status})`);
  return await res.json();
}

export async function POST(request: Request) {
  const origin = siteOrigin(request);
  if (!origin) return json({error: "Invalid request."}, 403);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({error:"Invalid request."}, 415);
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return json({error:"Request too large."}, 413);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
  } catch {
    return json({error:"Invalid request."}, 400);
  }
  const tool = equipment.find(t => t.slug === body.slug && !!t.downloadUrl);
  if (!tool) return json({error:"Software is unavailable."}, 404);
  const toolPath = `/music/equipment/${tool.slug}`;
  try {
    if (body.action === "verify") {
      const id = body.sessionId;
      if (typeof id !== "string" || !/^cs_(?:test|live)_[a-zA-Z0-9]{10,240}$/.test(id))
        return json({error:"Invalid checkout session. You can still download free."}, 400);
      const session = await stripe(`checkout/sessions/${encodeURIComponent(id)}`);
      const good = session.mode === "payment" && session.status === "complete" &&
        session.payment_status === "paid" && session.currency === "usd" &&
        Number.isInteger(session.amount_total) && session.amount_total >= minimumPaidCents &&
        session.amount_total <= maximumCents &&
        session.metadata?.purpose === "goodymoog_equipment" &&
        session.metadata?.tool === tool.slug;
      if (!good) return json({error:"Payment hasn't been confirmed. You can still download free."}, 409);
      return json({unlocked:true, amount:session.amount_total});
    }
    if (body.action !== "start" || !validAmount(body.amount))
      return json({error:"Enter $0 or an amount between $0.50 and $1,000."},400);
    if (body.amount === 0) return json({unlocked:true}); // Optional payments: no payment session for free copies.
    if (typeof body.requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(body.requestId))
      return json({error:"Invalid request."},400);
    const form = new URLSearchParams({
      mode:"payment",
      "payment_method_types[0]":"card",
      "line_items[0][quantity]":"1",
      "line_items[0][price_data][currency]":"usd",
      "line_items[0][price_data][unit_amount]":String(body.amount),
      "line_items[0][price_data][product_data][name]":`Goodymoog ${tool.name} — Pay what you will`,
      "metadata[purpose]":"goodymoog_equipment",
      "metadata[tool]":tool.slug,
      "payment_intent_data[metadata][purpose]":"goodymoog_equipment",
      "payment_intent_data[metadata][tool]":tool.slug,
      success_url: `${origin}${toolPath}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${toolPath}`,
    });
    const session = await stripe("checkout/sessions", form, `gm-equipment-${body.requestId}`);
    if (typeof session.url !== "string" || new URL(session.url).origin !== "https://checkout.stripe.com")
      throw new Error("Missing checkout URL");
    return json({url:session.url});
  } catch {
    return json({error:"Checkout is temporarily unavailable. You can still download free."},503);
  }
}
