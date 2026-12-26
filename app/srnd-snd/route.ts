import { readFile } from "node:fs/promises";
import path from "node:path";

// Same local library, with the Srnd Snd catalog as the entry point.
export const dynamic = "force-static";
export async function GET() {
  const template = await readFile(path.join(process.cwd(), "public/graphite-library/studio.html"), "utf8");
  const html = template
    .replace('<html lang="en"', '<html lang="en" data-entry="srnd"')
    .replace("Library · Goodymoog Graphite", "Srnd Snd · Goodymoog")
    .replace("Build collections from your own music and prepare memory cartridges for Graphite.", "Srnd Snd is the streaming service that powers Graphite. Browse releases by artist, genre and sound.")
    .replace("www.goodymoog.com/library", "www.goodymoog.com/srnd-snd");
  return new Response(html, {headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  }});
}
