# Goodymoog Radio

Copy `app/radio/` into your existing Next.js App Router project (or `src/app/radio/` if your app lives in `src`). No dependencies, environment variables or changes to the root layout, header, music CSS or Player XII are required.

Add this entry under More Art in your existing `app/music/page.tsx` sidebar (do not replace the page):

```tsx
<li><a href="/radio">Radio</a></li>
```

Run `npm run dev`, then visit http://localhost:3000/radio. Edit `app/radio/tracks.ts` to replace the four illustrative tracks with your own selections. Each id is the `v` parameter of an official YouTube video URL. Use unique IDs and verify that the videos allow embedding in your region.

The player loads only after a click. It uses YouTube's visible embedded playlist with native controls. The playlist rotates from the chosen track; the embedded player controls progression and looping. Browser autoplay rules, ads, geographical and embedding restrictions can affect playback. Direct YouTube links provide a fallback. Stop radio removes the player. This is on-demand playlist listening, not a synchronized live radio station. Do not download or rehost third-party music without the required rights. For actual public linear broadcasting, investigate applicable licensing and a suitable streaming provider.

References: https://developers.google.com/youtube/player_parameters and https://developers.google.com/youtube/terms/developer-policies-guide

The full Next.js repository was not supplied; validate using `npm run build` and test playback in your local browser before deploying.
