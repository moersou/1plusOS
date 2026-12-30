# 1plus.me

1plusOS (moersou/1plusOS), a fork of pseudoyuOS: Neil's blog and archive, dressed as Person of Interest's Machine. Vue 3 and vite-ssg (a fork of antfu.me), deployed through Netlify's Git integration on `main`, with no Actions; `netlify/functions/api.ts` adapts the Vercel-style API routes because Netlify does not run `api/` functions itself. The Vercel config remains for Vercel deployments. The design is `docs/artideck/specs/2026-12-05-machine-redesign-design.md`; its two dated update sections at the top win over the rest of it.

## Rules the code can't hold

- POI first: every style, motion and number stands for one concept from the show and one piece of real data (posts, dates, Daily, photos, the house, the cats, Beijing time). No decorative randomness, counters or serials.
- Yellow is focus only: the follow frame, the current row, the title strip of the window in front. The exceptions are the identity frames (ADMIN and ASSET boxes on the watch panel, /house, the Machine's view, CRT channel 4, /photos). Red is threats only (Samaritan, REC). No green. A new yellow thing needs one of those reasons.
- A window that isn't in front says so: `html.away` (MachineLayer) dims the title strip's name and hides the follow frame, as poi's `.wbar.back` does for a window drawn behind. Something new that is yellow for focus belongs under that rule too.
- Every easter egg is in `src/logics/finds-list.ts` so the footer's ANOMALIES count stays true, has a way out, a touch alternative, and nothing under reduced motion. Reading a post never runs into one.
- Privacy: never the current employer or role (work history stops at the previous job); location to the city (Chongqing). Blocked words are the deployment env `MACHINE_BLOCK`, never in the repo. Visitor numbers and reads stay in localStorage.
- The show's own material (stills, clips, audio, logo, fonts) never goes in the repo. `src/logics/show-manifest.json` holds the sound and image slots; files are in `public/assets/show/`, their sources in `SOURCES.md` there. Sounds are files only, no synthesis.
- Floors: layout shift 0 on home and a post; no text under 10px; touch targets 44px; the home's first script about 116 KB gzip (spec, round 7), so anything the first paint can do without loads later (`later()`, a dynamic import).

## Traps

- A dynamic import cached as `x ??= import(...)` keeps a failed load for the rest of the visit. Use `once()` from `src/logics/stale.ts`, which asks again after a failure.
- After a deploy, an open tab's old chunk names 404 (no Skew Protection). `main.ts` handles Vite's `vite:preloadError`: a page being opened is loaded whole from the server; a part that failed while reading waits for the next page opened, so a reader is never reloaded mid-post; offline, nothing happens. Only a build shows this: dev never fires the event.
- The AudioContext lives in `sfx.ts` and goes through `src/logics/audio.ts`: iOS leaves it `interrupted` or `suspended` after a call or a trip away, and closes it after long enough. Never `new AudioContext()` anywhere else. A sound asked while it is away is dropped, not queued to play late.
- `/api/ask` holds the model keys (`ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) in the deployment env only (Vercel or Netlify); which model answers is in `api/ask.ts` (the spec's Gemini line is older). The memory index (`api/_data/index/`) is server only: `scripts/check-client-index.ts` fails the build if any of it reaches `dist`.
- Netlify applies redirects ahead of function paths. The site's pages are prerendered, so there is no `/* -> /index.html` fallback: adding one would swallow `/api/*` and `/daily/feed.xml` before `netlify/functions/api.ts` can answer them.
- The desk is three.js (`src/three/desk/`). `deskMode` gives `none` (DOM objects) without WebGL, under Save-Data or on a weak device, and `still` under reduced motion or a battery saving itself (`src/logics/battery.ts`, Chromium only). It is decided when the desk starts; the CRT's flicker follows the battery live.

## Sounds

Every sound is silent before the visitor's first click or key, in a hidden tab, with SOUND off in the status line (localStorage `machine.sound-on`), when its slot in the manifest is empty, while the context is away (above), past six at once, or when asked again within its own gap (`SLOT` in `sfx.ts`). `tick`, `rx`, `blip` and `keyUp` never play: a sound answers something the visitor did, once (Neil 12-06).

| Event                                                   | Sound                                                                                                                          | Raised by                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| key on the CRT panel, Enter in its terminal, a desk key | `key` (`press`)                                                                                                                | MachineCrt, DeskScene, PhoneBooth |
| typing in the terminal                                  | `type` (`keystroke`)                                                                                                           | MachineCrt                        |
| PWR                                                     | `latch`, then `off` or `on` (`boot-sound`)                                                                                     | MachineCrt                        |
| YEAR or TOPIC knob notch, a swipe across the glass      | `detent` (`knob`)                                                                                                              | MachineCrt                        |
| changing channel                                        | `static` (`tune`)                                                                                                              | MachineCrt                        |
| degauss, SIMULATE                                       | `degauss`                                                                                                                      | MachineCrt                        |
| printer FEED, TEAR                                      | `feed`, `tear`                                                                                                                 | ReceiptPrinter, DeskOverlay       |
| a photo to the bottom of the pile                       | `paper` (`print`)                                                                                                              | PhotoPrints                       |
| handset up or down, dialling                            | `lift`, `hangup`, `dtmf`                                                                                                       | PhoneBooth                        |
| a tape into the player                                  | `tape`                                                                                                                         | TapeShelf                         |
| the Machine's view on or off (M)                        | `sweep`, `unsweep` (`scan`, `unscan`)                                                                                          | sound.ts                          |
| Samaritan takes over                                    | `samaritan`                                                                                                                    | sound.ts                          |
| line 4 rings                                            | `ring`, every 6 s, at most 6, only on home and /chat after a touch there; its own mute beside the phone (`machine.ring-muted`) | sound.ts `ringTone`, line4.ts     |

## How to verify

- Tests are Node's runner through tsx, no framework. One file runs here: `npx tsx --test src/logics/_tests/<name>.test.ts`. The whole suite, lint and the build (`pnpm test`, `pnpm lint`, `pnpm build`) run here too and wait for a slot: heavy-guard puts `~/Developer/alma/infra/skills/fleet/scripts/mini-run.sh` in front.
- Dev: `pnpm dev` on port 3333. The sounds, the stale-chunk handling and the first-script size only show in a build (`pnpm build && pnpm preview`).
- Look at home, /posts, a post, /daily, /photos and /house at 1440 and 390 wide, in DAY and NIGHT, with reduced motion, and at the iPhone Duo's folded 466 wide. Phone checks run on mini's simulators (shut them afterwards).
- After a push to `main`: check the Netlify production deployment for the commit (or Vercel's if that target is used), then read the change back on https://1plus.me.
