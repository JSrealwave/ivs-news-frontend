# Directory logo cache baseline

Measured 2026-12-14 against production (`https://www.ivsnews.com/directory`, 101 active providers). No production code was changed.

## How logos are requested

Provider cards render through `ProviderLogo` → `SmartImage`, which uses a plain `<img>` (`components/SmartImage.tsx` disables `next/image`). `next.config.ts` has no `images` config.

The browser URL is chosen by `preferLocalProviderLogoUrl`: a bundled `/logos/...` file wins over the database `logo_url`, by website host and then by name (`lib/local-provider-logos.ts`). `getDirectoryProviders` runs that mapping on the server. The browser does not call Supabase.

On the live directory HTML:

- 83 `<img src="/logos/...">` tags, all `loading="lazy"`.
- 18 cards have no image and show the initials placeholder.
- Every logo path also appears once in the RSC payload. That does not add a second request.
- `/_next/image` on this page is only the site header (8 optimizer URLs). Provider logos do not go through it.
- `/news` does not emit `/logos/` image tags.

Database `logo_url` values for the 101 active rows:

| Shape | Rows |
| --- | ---: |
| `/logos/...` | 39 |
| null | 61 |
| `brandfetch.com` (Oosto; overridden by `/logos/oosto.jpeg`) | 1 |

The configured Supabase project has **zero Storage buckets**. No directory response contains `supabase.co` or `/storage/v1/`. Logo bytes are static files on Vercel, not Supabase Storage.

The directory page is prerendered (`revalidate = 3600`). A fresh HTML fetch was `X-Vercel-Cache: HIT` at age ~25 minutes. Supabase is queried when that page regenerates, not on each visit. That providers query is about **35 KB**. The `/news` feed query (80 rows, `revalidate = 60`) is about **81 KB**. Those are the directory-related Supabase reads, and they are not logo files.

## Cache headers

All 83 logo URLs returned:

```
Cache-Control: public, max-age=0, must-revalidate
```

A follow-up GET of `/logos/verkada.png` was a Vercel CDN hit with a stable `ETag`. `If-None-Match` and `If-Modified-Since` both returned **304** with an empty body. An unconditional GET returned the full file again.

So the CDN keeps the file, and a browser that stored it can revalidate instead of downloading it again. `max-age=0` still forces that revalidation on every page view. A new browser, or one that did not keep the response, downloads the full file.

## Size and repeat fetches

| | |
| --- | ---: |
| Unique logos on `/directory` | 83 |
| Requests for a full scroll | 83 (lazy, so the first screen is fewer) |
| Total bytes | 732,648 (~715 KB) |
| Average | 8.8 KB |
| Median | 5.4 KB |
| Smallest | 1.3 KB (`puretech.png`) |
| Largest | 47 KB (`scylla.png`) |

Same-logo re-fetch within one page load: once. The path is duplicated in the HTML, not in `<img>` tags.

Repeat visits: one conditional request per logo. Body bytes stay at zero when the `ETag` matches. Cold visits pay the full ~715 KB from the Vercel CDN.

Largest files, if a later pass shrinks assets: `scylla.png` 47 KB, `sighthound.png` 38 KB, `march-networks.png` 34 KB, `irisity.png` 32 KB, `rbtec.png` 28 KB, `omnilert.png` 23 KB, `openeye.png` 21 KB, `opsys.png` 20 KB.

## Recommended next steps

1. **Leave logos off Supabase Storage.** Putting these files in Storage would add a new egress source. The current path does not use Storage at all. If the Supabase dashboard shows high egress, check Database / API (the `/news` 60-second revalidation is the hottest read), not logo files.
2. **Lengthen `/logos` cache headers.** A `headers()` rule or `vercel.json` entry such as `public, max-age=86400, stale-while-revalidate=604800` would stop repeat visitors from revalidating every view. Do not mark them `immutable` unless the filename changes when the file changes. Same-name replacements would stay stale until `max-age` expires.
3. **Skip Image Optimization for now.** Cards are 52px and the median file is already 5 KB. Routing 83 logos through `/_next/image` would add optimizer requests for a small byte win. Worth it only if Vercel image bandwidth, not Supabase, is the bill to cut.
4. **No CDN proxy in front of Storage.** There is no Storage origin to proxy.
5. **Optional later:** recompress the eight files above 20 KB. That cuts cold-load weight on Vercel. It does not change Supabase egress.
