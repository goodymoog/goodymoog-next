import { readFile } from "node:fs/promises";
import path from "node:path";

// The library runs in its own document, without site analytics or the persistent radio.
export const dynamic = "force-static";
export async function GET() {
  const html = await readFile(path.join(process.cwd(), "public/graphite-library/studio.html"), "utf8");
  return new Response(html, {headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  }});
}
