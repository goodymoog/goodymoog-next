import { isIP } from "node:net";
import { trustedOrigin, isJson, smallJson } from "../../../lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The existing Goodymoog contact inbox. Never accept a destination from the browser.
const inbox = "https://usebasin.com/f/93e585e24fbe";
const artistFields = new Set(["kind", "email", "release", "note", "website", "artist", "link"]);
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

function fail(status: number, error: string, retry?: number) {
  return Response.json({ ok: false, error }, {
    status, headers: retry ? { ...headers, "Retry-After": String(retry) } : headers,
  });
}

// Independent, bounded per-instance limit. Inquiries must not consume the checkout or login quota.
const attempts = new Map<string, number[]>();
function retryAfter(request: Request) {
  const ip = process.env.VERCEL === "1"
    ? request.headers.get("x-vercel-forwarded-for")?.trim() || request.headers.get("x-forwarded-for")?.trim() || ""
    : "";
  let key = isIP(ip) === 4 ? ip : "shared";
  if (isIP(ip) === 6 && !ip.includes("%")) {
    const [a, b] = new URL("http://[" + ip + "]").hostname.slice(1, -1).split("::");
    const left = a ? a.split(":") : [], right = b ? b.split(":") : [];
    key = [...left, ...Array(8 - left.length - right.length).fill("0"), ...right].slice(0, 4).join(":");
  }
  const now = Date.now(), windowMs = 600_000;
  const times = (attempts.get(key) || []).filter(time => time + windowMs > now);
  if (times.length >= 4) return Math.ceil((times[0] + windowMs - now) / 1000);
  attempts.delete(key);
  if (attempts.size >= 2048) attempts.delete(attempts.keys().next().value!);
  attempts.set(key, [...times, now]);
  return 0;
}

function field(raw: unknown, max: number, multiline = false) {
  if (typeof raw !== "string" || raw.length > max) return null;
  const single = multiline ? raw.replace(/[\r\n\t]/g, "") : raw;
  if (/[\p{Cc}\u2028\u2029]/u.test(single)) return null;
  return raw.trim();
}

function releasePage(value: string) {
  if (!/^https:\/\/[^/]/i.test(value) || /[\s<>\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

function validEmail(value: string) {
  const parts = value.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  const labels = domain.split(".");
  return local.length <= 64 && local.split(".").every(s => /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(s))
    && labels.length > 1 && labels.every(s => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(s));
}

export async function POST(request: Request) {
  if (!trustedOrigin(request)) return fail(403, "Open the form on Goodymoog and try again.");
  if (!isJson(request)) return fail(415, "Send the form as JSON.");
  const parsed = await smallJson(request, 10_240);
  if (parsed.status !== 200) return fail(parsed.status, "Check the length and format of your inquiry.");
  const form = parsed.value;
  if (form.kind !== undefined && form.kind !== "artist") return fail(400, "Only artist inquiries are accepted.");
  if (Object.keys(form).some(key => !artistFields.has(key)) || form.website !== "")
    return fail(400, "Check the form and try again.");

  const name = field(form.artist, 80), release = field(form.release, 120);
  const email = field(form.email, 254), link = field(form.link, 500);
  const note = form.note === undefined ? "" : field(form.note, 600, true);
  if (!name || !release || note === null) return fail(400, "Check the name, release title and note.");
  if (!email || !validEmail(email))
    return fail(400, "Enter a valid email address.");
  const page = link && releasePage(link);
  if (!page) return fail(400, "Use an HTTPS link to the release page without sign-in details.");
  const retry = retryAfter(request);
  if (retry) return fail(429, "Please wait a few minutes before sending another inquiry.", retry);

  // Only plain text fields leave the server. The supplied link is never requested here.
  const body = new FormData();
  body.set("subject", "Srnd Snd artist inquiry");
  body.set("email", email);
  body.set("message", [
    "Artist: " + name, "Release: " + release, "Release page: " + page,
    "Reply to: " + email, ...(note ? ["", note] : []),
  ].join("\n"));

  try {
    const response = await fetch(inbox, {
      method: "POST", body, headers: { Accept: "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    });
    if (response.ok && (await response.json())?.success === true)
      return Response.json({ ok: true }, { headers });
  } catch {
    // Do not log personal data, provider responses or request details.
  }
  return fail(502, "We couldn’t confirm delivery. Please try again later.");
}
