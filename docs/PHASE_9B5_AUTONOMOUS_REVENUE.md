# ClipStudio V2 — Phase 9B.5: The Autonomous Revenue Engine ("Money-First Autopilot")

**Status:** Complete & Verified  
**Migration:** `0005_phase9b5_autonomous_revenue` (`daemon_runs`, `dm_triggers`, `lead_magnets`, `ugc_packs`, plus smart-routing columns on `cloaked_links`)  
**Stack Locks Preserved:** `vite ^7.3.8`, `@vitejs/plugin-react ^5.2.0`, `zod ^4.3.0`, `resolveDataDir()`, `CLIPSTUDIO_SKIP_V1_IMPORT`, `isRequestHttps`

---

## 1. Six Integrated Autonomous Revenue Engines

1. **Money-Backward Expected Value (EV) Matrix (`evMatrixService.ts`, `evExecuteService.ts`):**
   - Cross-scores every active `research_signals` entry against every active `affiliate_offers` and `clipping_bounties` pool using transparent SQLite-grounded math:
     `EV = P(Distribution) * EstViews * (AdRPM/1000 + DirectCTR * OfferEPC + DMorLPOptInRate * Effective12mLTV + CappedBountyCPM/1000)`.
   - Separates Evergreen Recurring LTV plays from Quick-Trend CPA & Clipping Bounty plays and flags **Hidden Gem** high-EV / low-competition pairings.
   - `POST /api/revenue/ev-matrix/execute` spins up a matched Clip + Smart CTA + Micro Lead Magnet (`/lm/:slug`) + draft `/lp/:slug` + `/go/:slug` + optional 12-Stage Mission, writing `audit_logs`.

2. **5 Guided "Make Money" Wizards + Scheduled Money Daemon (`wizardsService.ts`, `wizardCatalog.ts`, `daemonService.ts`):**
   - **5 Interactive Wizards** (Guided Preview OR 1-Click Auto mode):
     1. *Money-Backward Affiliate Sprint*
     2. *Paid Clipping Bounty Hunter*
     3. *Comment-to-DM Lead Machine*
     4. *Viral Resurrection & Geo-Clone*
     5. *Brand UGC & Paid-Ad Creative Pack* (3×2×2 matrix + pricing/buyout + public `GET /ugc/:token`)
   - **Scheduled Money Daemon** (`money_daemon_cycle` job registered in `scheduler.ts`):
     - Configurable `workspace_config.money_daemon_policy` (`enabled`, `cadence`, `maxDailyRuns`, `dailyCloudSpendCapUsd`, `autonomyLevel`, `targetNiches`, `minEvThresholdUsd`).
     - Executes Signal/EV Matrix -> Clip + 3 Trial Hooks + DM Trigger + Lead Magnet + draft `/lp` -> 5-Persona Stress Test + Compliance Pre-Flight -> creates pending `ASK` `approval_gates` for live publish/funnel activation -> records `daemon_runs` & `audit_logs`.

3. **Comment-to-DM Trigger Engine & Instant Micro Lead-Magnet Generator (`dmTriggerService.ts`, `leadMagnetService.ts`, `leadMagnetHtml.ts`):**
   - CRUD + live Simulator (`/api/revenue/dm-triggers/*`) + HMAC-SHA256 webhook (`POST /api/webhooks/dm-comment`) matching `contains`/`exact` keywords, generating personalized DM replies with tracked `/lp` or `/go` links, logging `dm_trigger_matched` in `attribution_events`, and comparing DM CTR vs Link-in-Bio CTR.
   - Instant Micro Lead Magnet Generator (`POST /api/revenue/lead-magnets/generate`) producing Cheat Sheets, Checklists, and 7-Day Blueprints served on mobile-first printable HTML & `.md` at `GET /lm/:slug` with strict `escapeHtml()` and FTC/UK ASA disclosure.

4. **Revenue Leak Watchdog & Dynamic Geo/Device `/go/:slug` Smart-Routing (`watchdogService.ts`, `linksService.ts`, `smartRoutingHelpers.ts`, `urlSafety.ts`):**
   - Audits active `/go/:slug` links, offers, Clipping Bounty pools (`>=95%` used or expired), zero-click stale links, and expiring Brand UGC usage rights (`revenue_watchdog` job + `POST /api/revenue/watchdog/run`).
   - Enforces `assertStrictPublicDestinationUrl()` (blocking `localhost`, `.local`, `.internal`, credentials, non-HTTP(S) schemes, and private/loopback/metadata IP ranges) on `fallbackUrl`, `geoRouting`, and `deviceRouting`.
   - `GET /go/:slug` inspects `CF-IPCountry` / `X-Geo-Country` / `Accept-Language` and `User-Agent` for regional & device routing, preserves Thompson Sampling bandits, and auto-routes to verified fallback offers/URLs on broken/paused primary offers.

5. **AI-Only Pre-Flight & Self-Healing Loops (`personaPanelService.ts`, `objectionLoopService.ts`, `resurrectionService.ts`, `uniquenessMutator.ts`):**
   - **5-Persona Stress Test** (`POST /api/revenue/clips/:id/persona-panel`): scores Skeptical Scroller, Time-Poor Buyer, Bored Teen, Competitor Snob, and DM Sharer; computes Sends Per Reach, optimal 55–72% Mid-Clip Soft-CTA timestamp, and EU AI Act Art. 50 status — plus 1-click 2-Pass Reflection Auto-Fix.
   - **Comment-Objection Self-Healing** (`POST /api/revenue/objections/heal`): creates (1) pending `ASK` gate for `/lp` FAQ update, (2) Step-2 objection-crusher email draft, and (3) 35s Objection Buster clip.
   - **Viral Resurrection & Geo-Clone** (`GET /api/revenue/resurrection-candidates`, `POST /api/revenue/resurrection/execute`): 3-hook Trial Reel relaunch and `DE/FR/ES/JP/BR` localization + `/go` geo-routing.
   - **FFmpeg Perceptual Uniqueness Mutator** (`src/server/render/uniquenessMutator.ts`): optional `tiktok_native` / `reels_native` / `shorts_native` / `fb_native` filter chains + `-map_metadata -1` via safe `execFile` argument arrays.

6. **Autonomous Revenue UI & 8 Registered AI Tools (`revenueTools.ts`, `AutopilotHubSubView.tsx`, `DaemonStatusCard.tsx`, `PersonaPanelCard.tsx`):**
   - Registered 8 tools in `toolRegistry.ts` (`compute_ev_matrix`, `run_money_wizard`, `run_money_daemon_cycle`, `create_dm_trigger`, `generate_lead_magnet`, `run_revenue_watchdog`, `run_persona_panel`, `heal_comment_objections`).
   - Integrated Dashboard Live Money Daemon card + quick launch, Affiliates `Autopilot & EV` 6-panel hub, Brain `Money Daemon` tab, Cut Studio 5-Persona Stress Test card, and `Platform Uniqueness` render selector.

---

## 2. Verification Summary

- `npm.cmd run lint` (`tsc --noEmit`): **PASS (0 errors)**
- `npm.cmd run build` (`vite build`): **PASS** (Vite `7.3.8`, zero `>500 kB` chunk warnings; largest chunk `vendor-charts` `426.11 kB`)
- `npm.cmd run test:e2e`: **PASS (7/7 specs)** — all 6 existing Phase 1–9B specs (`01`–`06`) + `07-autonomous-revenue-engine.spec.ts` passing with 0 errors and 0 horizontal overflow.
