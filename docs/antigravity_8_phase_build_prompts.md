# ClipStudio V2 — Antigravity 8-Phase Build Playbook

## Pre-Flight Setup (Run Once Before Phase 1)

1. Save both handoff files into `E:\Key\Projects\ClipForge\AG\docs\`:

   * `E:\Key\Projects\ClipForge\AG\docs\CLIPSTUDIO_V2_BLUEPRINT.md`

   * `E:\Key\Projects\ClipForge\AG\docs\ANTIGRAVITY_8_PHASE_PROMPTS.md`

2. In your project terminal, create a clean rebuild branch so V1 stays safe on `main`:

   ```
   cd E:\Key\Projects\ClipForge\AG
   git checkout -b v2-rebuild
   
   ```

3. Run **one phase at a time** in Google Antigravity. Do not advance until every item in that phase's **Acceptance Gate** passes. After each phase, paste Antigravity's checkpoint summary back into our planning chat for Stage 7 review.

## Phase 1 — Core Spine, 22-Table SQLite/Drizzle DB, Auth/Vault & 9-Workspace Shell

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md completely before writing code.
We are building ClipStudio V2 on branch `v2-rebuild` in E:\Key\Projects\ClipForge\AG with 100% V1 feature parity and clean modular architecture.

Execute PHASE 1 ONLY (Core Spine, Database, Auth/Vault, Job Queue & 9-Workspace Shell):
1. Install required packages: `drizzle-orm`, `better-sqlite3`, `@types/better-sqlite3`, `drizzle-kit`, `zod`, `zustand`, `@tanstack/react-query`, `express-rate-limit`. Keep existing Tailwind v4, React 19, Recharts, D3, Lucide, JSZip, ws, and @google/genai packages.
2. Scaffold the clean V2 folder structure under `src/shared/`, `src/server/`, and `src/client/` as defined in Section 4 of `docs/CLIPSTUDIO_V2_BLUEPRINT.md`. Keep every file modular (<350–400 lines).
3. Implement `src/server/db/client.ts` (SQLite WAL mode, foreign_keys=ON, busy_timeout=5000) and `src/server/db/schema.ts` with all 22 Drizzle tables specified in Section 5 of the blueprint. Add `drizzle.config.ts` and auto-migration bootstrap in `src/server/db/migrate.ts`.
4. Build `src/server/db/importV1.ts`: an idempotent startup migrator that detects existing `data/workspace.json` and `pipeline.config.json` and imports V1 clips, config, VOD sessions, affiliate offers, landing pages, long-form blueprints, and research opportunities into SQLite without duplicating records on restart.
5. Implement `src/server/modules/auth/` and `src/server/middleware/`:
   - Auto-generate and persist `SESSION_SECRET` and `VAULT_MASTER_KEY` in `.env` if missing (never ephemeral random secrets).
   - Implement `users` (scrypt hashing), DB-backed `sessions` (HTTP-only cookie + scoped Bearer token), and `secrets_vault` (AES-256-GCM encryption, masked reads).
   - Protect all `/api/*` routes with auth middleware (except `/api/auth/*`, `/api/health`, `/api/public/*`, and `/api/webhooks/*`).
   - Add Zod request validation middleware, consistent `{ ok, data, error }` JSON envelopes, rate limiting, and `audit_logs` helper.
6. Build `src/server/jobs/queue.ts` (SQLite-backed async job queue with retry/backoff) and `src/server/jobs/scheduler.ts` skeleton.
7. Build the new React 19 + Zustand + TanStack Query frontend shell (`src/client/`):
   - Broadcast Studio theme (`#080A0F` / `#0E1117` / `#151922`, `#E1392B` crimson, Bricolage Grotesque / DM Sans / JetBrains Mono, dark + light parity).
   - Dual-rail sidebar with the **9 consolidated workspaces** + **Simple / Pro Studio** toggle (Simple shows the 5 core daily workspaces).
   - TopBar with workspace breadcrumb, global `Live Data | Forecast Simulation` pill, `Cmd+K` launcher, `Cmd+J` Copilot toggle, Theme toggle, Settings/Hotkeys button, and Account/Secrets Vault modal.
   - Placeholder shells for workspaces 2–9 so the app compiles and navigates cleanly while Phase 2–8 fill them in.

ACCEPTANCE GATE (Verify and report proof before stopping):
- Run `npm run lint` (`tsc --noEmit`) and `npm run build` with zero errors.
- Boot the server and verify:
  1. Unauthenticated `GET /api/clips` returns `401`.
  2. Registering/signing in sets a persistent session that survives a full server restart.
  3. Saving an API key in `secrets_vault` stores encrypted ciphertext in SQLite and returns only a masked preview.
  4. V1 `data/workspace.json` + `pipeline.config.json` import cleanly into SQLite and remain idempotent across restarts.
- Report files created, test outputs, and any issues encountered.

```

## Phase 2 — 5-Lens Main Dashboard, Unified Tool Registry & Persistent Copilot Drawer

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 1, 6 & 8). Phase 1 is complete.

Execute PHASE 2 ONLY (5-Lens Command Dashboard + Persistent Right-Rail Copilot Drawer + Approval Gates):
1. Build `src/server/ai/router.ts`:
   - 5-tier Compute Router (`manual-free`, `windows-pc-local` LM Studio, `cloud-budget` Flash-Lite, `cloud-standard` Gemini, `cloud-flagship`) with server-side monthly spend cap enforcement, pre-flight cost estimator, and credit ledger logging.
2. Build `src/server/ai/toolRegistry.ts`:
   - Central typed tool registry defining tool schemas (Zod), `gatePolicy` (`auto` | `ask`), and `estCostUsd`.
   - Enforce `ASK` gates server-side: when an `ASK`-gated tool is invoked in autonomous mode, create a `pending` row in `approval_gates`, log to `audit_logs`, and return an interactive Approval Card payload instead of executing immediately.
3. Build `src/server/modules/brain/` endpoints for:
   - `POST /api/brain/copilot/chat` (context-aware chat accepting `{ message, mode: "guide" | "auto", activeWorkspace, activeEntityId }`),
   - `GET /api/brain/approvals`, `POST /api/brain/approvals/:id/resolve` (`approve` | `edit_approve` | `reject`).
   - `GET /api/dashboard/summary?mode=live|forecast` aggregating real DB counts, revenue, active alerts, experiments, jobs, and SelfMem rules (NO hardcoded `0.72x`–`1.58x` fake multipliers in `live` mode).
4. Build the **5-Lens Command Dashboard** (`src/client/workspaces/dashboard/`):
   - Lens 1: **Executive Command** (4-KPI strip, Action Inbox with pending `ASK` approvals + ROI surges + rival triggers + sponsor alerts, Today's Pulse).
   - Lens 2: **Production Pipeline** (`Cards | Board | Table | Calendar` switcher across Shorts, Carousels, and Long-Form with inline Clip Health gauges).
   - Lens 3: **Money & Affiliates** (Evergreen Recurring/Lifetime MRR & LTV vs. Quick-Trend CPA & Clipping Bounties + live `/go` & `/lp` summary + mini-Sankey).
   - Lens 4: **Split-Test Lab** (Active A/B & Bandit experiments with confidence meters, traffic split weights, and 1-click Promote Winner).
   - Lens 5: **AI Brain** (Recent SelfMem rule changes, active Mission status, Swipe File count, Local LM Studio & Backup status).
   - Persist the user's preferred default dashboard lens in `users.preferences_json`.
5. Build the **Persistent Right-Rail Copilot Drawer** (`Cmd+J`, collapsible 380px panel mounted across all 9 workspaces):
   - Shows live Screen Context Pill (`Context: Workspace · Entity`).
   - Header toggle: **Guide Me (Step-by-Step)** vs. **Just Do It (Autonomous)**.
   - Renders interactive **Approval Cards** (`Approve` / `Edit Args` / `Reject`) inline in the chat thread.
   - Renders inline **👍 Save to Playbook / 👎 Avoid Pattern** buttons on AI responses.

ACCEPTANCE GATE:
- `tsc --noEmit` and `vite build` pass.
- Switching all 5 Dashboard lenses works smoothly, persists default lens across reload, and cleanly toggles `Live Data | Forecast Simulation`.
- Opening Copilot (`Cmd+J`) detects the active workspace; triggering an `ASK`-gated tool pauses with an inline Approval Card, writes to `approval_gates` + `audit_logs`, and executes only after clicking Approve.

```

## Phase 3 — SelfMem Self-Learning Brain, Training Studio & Real 12-Stage Missions

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 1, 5 & 6). Phases 1–2 are complete.

Execute PHASE 3 ONLY (SelfMem Playbook Engine, 2-Pass Grounded Reflection, Training Studio & Real 12-Stage Missions):
1. Build `src/server/ai/selfMem.ts`:
   - Full CRUD & lifecycle tools (`add`, `replace`, `merge`, `demote`, `delete`) over `playbook_rules`.
   - Implement `compilePlaybookContext(domain, niche, platform)` which selects top `proven_winner` rules and top `is_anti_pattern` rules weighted by `confidence_score * log(sample_size + 1)` for automatic prompt injection across all AI generators.
2. Build `src/server/ai/reflection.ts`:
   - Bounded 2-pass Grounded Reflection wrapper: Pass 1 drafts output with compiled Playbook context; Pass 2 critiques against proven winners, anti-patterns, and platform rules (duration, ASA/FTC disclosure), returning `{ output, critiqueNotes, rulesApplied }`.
3. Build `src/server/modules/brain/` training & mission routes:
   - Thumbs up/down feedback endpoint + Swipe File vault CRUD (`training_feedback`), with 1-click "Distill into Playbook Rule".
   - Scheduled Self-Learning cycle job (`self_learn_cycle`) registered in `jobs/scheduler.ts` that analyzes recent performance + web discoveries and proposes `hypothesis` rules.
   - **Real 12-Stage Autonomous Mission Runner:** Replace all V1 mocked stages (`translate`, `review`, `optimize`, `monitor`, `learn`) with real service/tool invocations, real per-stage `ASK`/`AUTO` gate pauses, and real Playbook rule updates at Stage 12.
4. Build Workspace 8: **AI Brain & Training** (`src/client/workspaces/brain/`):
   - Sub-views: `12-Stage Missions`, `SelfMem Playbook Rules` (filter by domain/niche/status, edit/promote/demote/retire), `Swipe File & Feedback Studio`, `Scheduled Learning Cycles`, and `Brand Voice & Policy`.
   - Wire Copilot Drawer 👍/👎 buttons directly into `training_feedback` -> Playbook candidate flow.

ACCEPTANCE GATE:
- `tsc --noEmit` and `vite build` pass.
- Clicking 👍/👎 on a Copilot message logs `training_feedback` and can distill a rule into `playbook_rules`.
- Generating a script or hook shows `rulesApplied` from `compilePlaybookContext` and 2-pass reflection notes.
- Launching a 12-Stage Mission executes real AI/service steps (no hardcoded `"ESPERA AL SEGUNDO 3"` or fake `"Variant B +3.1%"` stubs) and pauses cleanly at `ASK` gates.

```

## Phase 4 — Unified Research & Intelligence Hub (With Format DNA & Bug Fixes)

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 2, 3 & 5). Phases 1–3 are complete.

Execute PHASE 4 ONLY (Unified Research & Intel Workspace — Zero V1 Duplication):
1. Build `src/server/modules/research/` backed by the `research_signals` SQLite table and `jobs/scheduler.ts`:
   - TrendPulse daily trend scanner (Google Search grounded + Pin Priority + Track Game).
   - Library-Gap Opportunity Discovery (with Jaccard novelty scoring against SQLite `clips`) + Competitor-Gap Scanner (editable rival channel watchlist + auto-drafted Opportunity briefs).
   - **NEW: Format DNA Cloner** (`POST /api/research/format-dna`) — Paste any viral short/long-form URL or transcript to extract structured Format DNA (audience promise, beat timeline, hook archetype, narration cadence, monetization angle) with 1-click save to Swipe File / SelfMem Playbook.
   - Competitor Viral Formula Reverse-Engineer (fix V1 bug: return & read `hookMechanic` consistently) + Competitive Niche Alerts with 1-click Rapid-Response Mission launch.
   - Deep Multi-Source Research Dossier (YouTube Comments, Reddit, X, TikTok, Newsletters) + Viral Editing Style Comment Sentiment Lab + Industry News Radar + Recurring Background Knowledge Acquisition Crawler (scheduled via SQLite job queue).
   - **NEW: Buying-Intent Comment Inbox** (`training_feedback` with `buying_intent_comment` type) — Extracts buyer-intent comments (price/link/tool questions) and drafts <60s localized replies (foundation for V2.1 auto-DM daemon).
2. Build Workspace 2: **Research & Intel** (`src/client/workspaces/research/`):
   - Standardize on the crisp `ResearchCommandCenterView` design language (`StudioKpiStrip`, `Cards | Board | Matrix` switcher, sticky Signal Inspector).
   - 5 clean sub-views: `Commander Deck`, `Gap & Rival Radar`, `Format DNA & Competitors`, `Audience, Comments & Sentiment`, and `Trends, News & Crawler`.
   - Fix V1 bugs: creating a clip from any Deep Research finding, Gap topic, or Counter-Clip properly applies the researched hook banner/template and opens Content Studio directly.

ACCEPTANCE GATE:
- `tsc --noEmit` and `vite build` pass.
- All 5 Research sub-views work from a single workspace with zero duplicate TrendPulse/Sentiment/News pages elsewhere.
- Creating a clip from Deep Research or Competitor Counter-Lab persists to SQLite, applies hook banner + template, and opens Studio with zero `undefined` toasts.
- Format DNA extractor saves structured DNA directly into Swipe File / Playbook.

```

## Phase 5 — Modular Content Studio, Real FFmpeg GPU Render, Carousels, VOD & Long-Form

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 2, 3, 4 & 5). Phases 1–4 are complete.

Execute PHASE 5 ONLY (Modular Studio, Full-Length FFmpeg Render Worker, 4:5 Carousel Builder, VOD Slicer & Long-Form):
1. Build `src/server/render/`:
   - `types.ts`: Clean `RenderEngine` plugin interface (FFmpeg implementation now; clean hook for V2.1 Remotion plugin).
   - `audioDsp.ts`: Port V1's pure-TS ITU-R BS.1770 integrated LUFS + `-1.0 dBTP` soft-knee limiter + 80Hz HPF + presence EQ + de-esser + dead-air trim + pace resampler.
   - `ffmpegWorker.ts`: Safe `execFile` (zero shell interpolation) full-length render worker auto-detecting NVIDIA NVENC (`h264_nvenc`) on Windows with automatic `libx264` fallback. Muxes ducked original audio + `-14/-11/-16 LUFS` WAV TTS + music bed + ASS subtitles + hook banner + watermark.
   - **Anti-Frustration Post-Render Verifier:** Probes output via `ffprobe` to verify exact aspect ratio/resolution (never silent 16:9 for 9:16), duration, A/V sync, and measured loudness before marking job `completed`.
   - `carouselRenderer.ts`: Generates 5–10 slide `1080x1350` (`4:5`) PNG slides + downloadable `.zip` across Tweet, iMessage, Data Card, and Checklist styles.
2. Build `src/server/modules/clips/`, `studio/`, `vod/`, and `longform/`:
   - Full V1 parity: Media Bin QA/DMCA/Batch/JSON Export, 6 vertical templates, 12-language localization, Hook Grader (fix V1 `0/100` toast bug), Clip Health 3-pillar scorer, TTS Voiceover Engine, Batch Template Applier, Cover CTR Simulator, Asset Alignment 30d MA dip injector, VOD ClipAnything (+2s arc guard) + Filler Scrubber + Auto-Montage.
   - **NEW: Baked-Subtitle Collision Detector** (warns & auto-shifts caption Y-zone if source video has burned-in captions).
   - **NEW: Platform Compliance & Disclosure Guard** (flags `25–58s` vs `65–90s` TikTok Creator Rewards, `>60s` YT Content ID block risk, "Inauthentic Content" check, and 1-click UK ASA / FTC `#ad` disclosure overlay).
   - **NEW: IG Trial Reels 3-Hook Generator** (forces 3 visually/audio-distinct openings).
   - **Upgraded 10m+ Long-Form Graduation:** Expands graduated Shorts into full script, chapter outline, B-roll shot list, TTS voiceover generation, and linked Recurring Affiliate + Email Funnel.
3. Build Workspace 3: **Content Studio** (`src/client/workspaces/studio/`):
   - Decompose V1's 152 KB `VerticalStudioView` into clean sub-components (`SourceCropMonitor`, `ProgramCanvas`, `TimelineDock`, `VoiceoverPanel`, `HooksRetentionPanel`, `CaptionsPanel`, `AudioMixerPanel`, `ReviewNotesPanel`, `ExportRenderPanel`).
   - Preserve 25-step Undo/Redo, customizable Global Hotkeys (3 NLE presets + live key recorder), `J/K/L` shuttle, and Slang Dictionary.
   - Add sub-views: `Media Bin & QA`, `9:16 Cut Studio`, `4:5 Carousel Builder`, `VOD Slicer`, `Faceless & 10m+ Long-Form`, and `Templates & Asset Alignment`.

ACCEPTANCE GATE:
- `tsc --noEmit` and `vite build` pass.
- Clicking "Render Full MP4" queues a SQLite job, renders a full-length audio-muxed 9:16 MP4 via FFmpeg (graceful fallback message if FFmpeg binary is absent), and logs `ffprobe` verification metadata in `clip_media_assets`.
- Hook Grader toast displays the true score; Carousel Builder exports 5+ `1080x1350` slides as PNG/ZIP; Compliance Guard flags $>60\text{s}$ YT Content ID risk and toggles ASA/FTC disclosure cleanly.

```

## Phase 6 — Dual-Track Affiliates, Paid Bounties, Live `/go` & `/lp`, Email Sequences & Media Kit

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 2, 5 & 7). Phases 1–5 are complete.

Execute PHASE 6 ONLY (Real Affiliate Vault, Clipping Bounties, Live Cloaker, Hosted Opt-In Pages, Email Sequences & Media Kit):
1. Build `src/server/modules/affiliates/`:
   - Dual-Track Offer Vault supporting **Evergreen Recurring/Yearly/Lifetime LTV**, **Quick-Trend CPA**, and **Paid Clipping Bounties** (Whop/Content Rewards pools, CPM, caps, required tags/logos, submitted URLs).
   - Native Commerce Tagging fields (`amazon_asin` for YT Shopping + `tiktok_shop_sku`).
   - **Live Link Cloaker (`GET /go/:slug`):** Public route logging real `link_click` in `attribution_events`, supporting Experiment/Bandit arm selection, dynamic sub-ID interpolation (`clip_id`, `cta_variant`, `platform`), and `302` redirect.
   - **Universal 3-Layer Attribution:**
     1. Signed S2S Postback Webhook (`POST /api/webhooks/postback/:network`) handling `conversion_initial`, `conversion_renewal`, and `conversion_clawback`.
     2. Coupon/Promo Code attribution endpoint.
     3. CSV Statement Importer for reconciling non-webhook recurring affiliate networks.
2. Build `src/server/modules/funnels/`:
   - **Real Hosted Mobile-First Bridge Pages (`GET /lp/:slug` & `POST /api/public/optin/:slug`):** Renders clean responsive opt-in HTML directly from the server, logs `lp_view` and `email_optin`, saves `subscribers`, queues Day-0 email delivery, and displays the optional **Post-Opt-In Instant Monetization Slot** (Beehiiv/SparkLoop/Upsell) before redirecting to the affiliate offer.
   - **Multi-Step Email Sequence Engine:** CRUD for `email_sequences` and `email_steps` (with Subject A/B variants), scheduled drip processor in `jobs/scheduler.ts`, and pluggable delivery adapter (`sandbox` default + `smtp` via nodemailer + `resend`/`brevo` HTTP API). Sandbox mode renders & stores full HTML emails in `email_deliveries` for safe inspection inside the UI.
   - **Auto-Generated Live Media Kit (`GET /mediakit`):** Public page driven by live fleet analytics + rate card calculator (usage rights `+25–75%`, exclusivity `+50–200%`, bundle pricing).
3. Build Workspace 5: **Affiliates & Funnels** (`src/client/workspaces/affiliates/`):
   - Sub-views: `Offer Vault (Recurring / Trend / Bounties)`, `Link Cloaker (/go)`, `Hosted Bridge Pages (/lp) & Post-Opt-In Slot`, `Email Sequences & Sandbox Inbox`, `3-Layer Attribution & CSV Import`, and `Sponsors & Live Media Kit`.

ACCEPTANCE GATE:
- `tsc --noEmit` and `vite build` pass.
- Visiting `GET /go/:slug` logs a real `link_click` row in `attribution_events` and redirects with sub-IDs.
- Submitting `POST /api/public/optin/:slug` creates a `subscribers` record, logs `email_optin`, renders the Post-Opt-In Monetization card, and logs a Day-0 email in the Sandbox Inbox.
- Posting a signed test payload to `POST /api/webhooks/postback/partnerstack` records a real `conversion_initial` + `conversion_renewal` and updates LTV metrics immediately.
- Visiting `GET /mediakit` renders the live auto-generated creator media kit.

```

## Phase 7 — Hybrid Split-Test Lab (A/B + Bandits) & Real-Event Attribution Analytics

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 1, 5 & 8). Phases 1–6 are complete.

Execute PHASE 7 ONLY (Hybrid A/B + Thompson Sampling Bandits & Live Event Analytics):
1. Build `src/server/modules/experiments/`:
   - Unified Experiment engine supporting both `classic_ab` (two-proportion z-test / statistical confidence) and `thompson_bandit` (Beta(`alpha`, `beta`) sampling that continuously shifts traffic weights ~80/20 toward outperforming `/go` links, `/lp` headlines, and email subjects while guarding against creative fatigue).
   - 1-click **Promote Winner to SelfMem Playbook** (`POST /api/experiments/:id/promote-winner` — `ASK` gated in autonomous mode): locks winner into `playbook_rules` (`proven_winner`) and optionally bakes layout/CTA defaults into `workspace_config`.
   - Real analytics aggregation endpoints reading from `attribution_events` (respecting `?mode=live|forecast` cleanly so simulated projections never pollute live numbers):
     - Clip $\rightarrow$ CTA Variant $\rightarrow$ Conversion Event Sankey data,
     - 30-Day Moving Average Organic vs. Sponsor Growth Velocity,
     - 90-Day Expected vs. Actual Revenue Forecast,
     - Real `24x7` D3 Viral Growth Heatmap (learned from actual `attribution_events` + published velocity, with Forecast fallback when empty),
     - Sponsor Health & Burn Rate (`CTR / $100` + `-10%` ROI drop alert),
     - 6-Platform SEO Pack Generator.
2. Build Workspace 6: **Split-Test & ROI Lab** (`src/client/workspaces/experiments/`):
   - Sub-views: `Clip & Trial Reel A/B`, `Funnel, Link & Email Bandits`, `Attribution Sankey`, `30d MA Velocity & 90d Forecast`, `24x7 Viral Heatmap`, and `Sponsor Health & SEO`.

ACCEPTANCE GATE:
- `tsc --noEmit` and `vite build` pass.
- Real `/go` clicks, `/lp` leads, and postback conversions from Phase 6 appear immediately in the Attribution Sankey under `Live Data` mode.
- Recording outcomes on a Thompson Sampling Bandit experiment visibly shifts arm traffic weights (`alpha`/`beta` updated in SQLite).
- Clicking "Promote Winner to Playbook" writes a `proven_winner` rule into `playbook_rules` and shows up in Workspace 8 (AI Brain).

```

## Phase 8 — Media & AI Lab, Publish/Fleet, Backups/Litestream, Remote Ops, Upgraded MCP & Academy

```
Read docs/CLIPSTUDIO_V2_BLUEPRINT.md (Sections 3, 4, 6 & 7). Phases 1–7 are complete.

Execute PHASE 8 ONLY (Final Parity Modules, Backups/Disaster Recovery, VPS Pack, ~24-Tool MCP & Updated Academy):
1. Build Workspace 4: **Media & AI Lab** (`src/client/workspaces/media-lab/`) + `src/server/modules/assets/` & `ai-lab/`:
   - Port V1's Asset Discovery Vault (public domain & meme templates + Saved Vault + Auto-Inject).
   - Port all 6 Multimodal AI Lab tools (Chatbot+Search, Live Voice WebSocket `/api/live-voice`, Image Create/Edit, Text/Img-to-Video, Audio Transcribe $\rightarrow$ Clip Captions, Lyria Music) AND all `$0` browser/local fallbacks (Canvas Cover Designer, 30fps WebM Motion Animator, 24kHz WebAudio Beat Synth, direct LM Studio chat).
   - Add **Pre-Flight Cost Badge** before any paid cloud media call fires and enforce `ASK` gate / monthly spend cap.
2. Build Workspace 7: **Publish & Fleet** (`src/client/workspaces/publish/`) + `src/server/modules/distribution/`:
   - Publish Desk & Calendar, **Flip-Direction Syndication** (IG Trial Reels $\rightarrow$ Graduate Winner $\rightarrow$ Syndicate Outward), Watermark-Free Auto-Syndication + Pre-Flight Compliance Guard, 12-Platform Expansion Engine, and 12-Locale Channel Fleet + Unit Economics CSV export.
3. Build Workspace 9: **System, Backups & Academy** (`src/client/workspaces/system/`) + `src/server/modules/system/`:
   - **Backups & Disaster Recovery Engine:**
     - Local atomic `VACUUM INTO` snapshot creator + 1-click Rollback UI + retention cleaner (7 daily, 4 weekly) logged in `backups_manifest`.
     - Automated daily **Markdown Knowledge Exporter** dumping `playbook_rules`, Swipe File, `affiliate_offers`, and `missions` into `data/exports/markdown/` (plus 1-click ZIP download).
     - Generate production `litestream.yml` (Cloudflare R2 continuous sync) and `docker-compose.vps.yml` (Ubuntu VPS graduation pack that auto-hydrates SQLite from R2 on startup) + `scripts/windows-worker.ps1`.
   - **Compute & Remote Ops:** 5-Tier Compute Router + Windows PC LM Studio ping + Discord/Telegram/WhatsApp two-way slash-command bridge (`/status`, `/revenue`, `/alerts`, `/approve`, `/top10`) + Discord Mission Success / ROI Surge config.
   - **Security & GitOps:** Secrets Vault UI, Audit Log viewer, `pipeline.config.json` live diff, GitHub Actions dispatch, Deploy Bundle ZIP.
   - **Updated 20-Chapter Pitch Deck & Training Academy:** Update the interactive guide and Complete Feature Atlas to document all 61 V1 features + all 8 Core V2 upgrades.
4. Upgrade `scripts/mcp-server.mjs`:
   - Connect directly to the unified V2 Tool Registry (`~24 tools`) with scoped Bearer token auth (`CLIPSTUDIO_MCP_TOKEN`) so external agents can run Research, Studio, Affiliates, Funnels, Bandits, SelfMem, Missions, and Backups safely.

ACCEPTANCE GATE (Final V2 Release Sign-Off):
- `npm run lint` (`tsc --noEmit`) and `npm run build` pass with zero errors.
- All 61 V1 features + all 8 Core V2 upgrades verified present across the 9 workspaces.
- 1-click Local Backup creates a verified SQLite snapshot and Rollback restores cleanly; Markdown Knowledge Export generates readable `.md` files.
- `node scripts/mcp-server.mjs` responds to `tools/list` with the full unified tool catalog and enforces Bearer auth.
- Deliver a complete V2 Release Summary & parity verification report.

```

## Stage 7 Checkpoint Template (Paste Back Into Gemini After Each Phase)

```
Phase [X] Complete:
- Build/Lint status: [pass/fail]
- Acceptance Gate results: [bullet list]
- Files added/modified: [summary]
- Any errors, warnings, or deviations: [notes]

```