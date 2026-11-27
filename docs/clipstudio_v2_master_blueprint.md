# ClipStudio V2 — Master Architecture, Parity & Engineering Blueprint

- **Project Root (Windows PC):** `E:\Key\Projects\ClipForge\AG`
- **Git Workflow:** Build V2 on a dedicated branch (`git checkout -b v2-rebuild`) while preserving V1 untouched on `main`.
- **Deployment Path:** Local-First on Windows PC (SQLite WAL + LM Studio + local GPU NVENC/CPU FFmpeg) $\rightarrow$ Zero-Friction Graduation to 24/7 Ubuntu VPS (`Docker Compose` + `Litestream` auto-hydration from Cloudflare R2).
- **Status:** Stage 6 Locked — Ready for Phased Antigravity Execution (Phases 1–8).

---

## 1. Locked Strategic & Product Decisions

| Decision | Locked Specification |
| :--- | :--- |
| **Optimization North Star (2A)** | **Stage-Specific Independent Winners:** Video hooks optimize for 3s hold + CTR; Landing pages optimize for opt-in %; Emails & Offers optimize for EPC + 12-Month/Lifetime LTV. Each funnel stage learns independently so a strong video is never penalized by a weak offer. |
| **3-Mode AI Control (2B)** | **Mode 1:** Full Manual UI Control. **Mode 2:** Guided Step-by-Step Copilot Drawer (`Cmd+J`). **Mode 3:** Autonomous "Just Do It" execution through one Unified Tool Registry with strict `ASK` / `AUTO` gates. |
| **Default `AUTO` vs `ASK` Gates** | **`AUTO` (Hands-Free):** Research sweeps, gap scans, Format DNA extraction, drafting scripts/hooks/captions/SEO/emails/carousels, TTS voiceovers, B-roll cues, draft landing pages, split-test math, local/R2 backups. **`ASK` (Human Approval Required):** Publishing live to social platforms, sending broadcast emails, pushing live landing page/affiliate link changes, spending paid cloud media credits (Video/Lyria/Pro Image), and baking major strategy rules into defaults. |
| **Hosting & Render Path (2C & 5C)** | **Local-First $\rightarrow$ VPS:** Native full-length local FFmpeg rendering (auto-detecting NVIDIA NVENC on Windows, falling back to `libx264`, muxing audio/TTS/music/ASS captions) + decoupled `RenderEngine` plugin slot for V2.1 Remotion animated templates. |
| **Navigation & Dashboard (4A–4C)** | **9 Consolidated Workspaces** (zero loss of the 61 V1 features) + **Simple / Pro Studio** toggle + **5 Switchable Main Dashboard Lenses** (`Command`, `Pipeline`, `Money & Affiliates`, `Split-Test Lab`, `AI Brain`) + global `Live Data \| Forecast Simulation` switch + standardized **Broadcast Studio UI**. |
| **Database & Backups (5A)** | **SQLite (WAL mode) + Drizzle ORM** (22 relational tables) + **Litestream $\rightarrow$ Cloudflare R2** continuous replication + scheduled local `VACUUM INTO` snapshots + daily human-readable Markdown Knowledge Export. |
| **Email Transport (5B)** | Pluggable **SMTP (e.g., Fastmail) + API (Resend / Brevo)** transport defaulting to **Sandbox Preview Mode ON** (renders and logs emails safely inside the app until *Live Sending* is toggled on). |

---

## 2. Core V2 Pre-Lock Expansion Upgrades (Research-Backed)

In addition to 100% V1 parity, Core V2 bakes in 8 high-ROI upgrades derived from 2026 creator software audits and late-2026 Shorts monetization changes:

1. **Paid Clipping Bounties & Content Rewards Tracker** *(Affiliates & Funnels)* — Track Whop/brand CPM clipping pools (pool budget, CPM rate, max payout cap, required logos/hashtags, submitted clip URLs, verified payout) alongside Recurring and Quick-Trend offers.
2. **TikTok & IG Photo Carousel / Slideshow Builder** *(Content Studio)* — Generate 5–10 slide `1080x1350` (`4:5`) carousels (Tweet, iMessage, Data Card, Checklist templates + final-slide save/CTA slide) to capture `+81%` engagement affiliate & lead funnels.
3. **Platform-Aware Compliance & Policy Pre-Flight Guard** *(Content Studio & Publish)* — Enforces:
   - Duration split coaching (`25–58s` rapid Shorts vs. `65–90s` TikTok Creator Rewards strictly $>60\text{s}$),
   - $>60\text{s}$ YouTube Shorts Content ID global-block audio warning (requires DMCA-free/royalty-free audio),
   - YouTube "Inauthentic Content" visual originality & template diversity check,
   - 1-click **UK ASA / US FTC / EU upfront disclosure** overlay & caption tag (`#ad` / affiliate notice).
4. **Instagram Trial Reels 3-Hook Generator + Flip-Direction Syndication** *(Studio & Publish)* — Generates 3 **visually and audio-distinct** openings (bypassing IG's text-only duplicate crackdown) and supports *IG Trial Reel $\rightarrow$ Graduate Winner $\rightarrow$ Syndicate Outward*.
5. **Native Commerce Tagging Slot** *(Affiliates & Funnels)* — Attach Amazon ASINs (YouTube Shopping auto-tagging, `+110%` product clicks) and TikTok Shop SKUs to offers, tracking both direct clicks and cross-platform Halo revenue.
6. **Post-Opt-In Instant Monetization Slot on `/lp/:slug`** *(Affiliates & Funnels)* — Configurable Paid Newsletter Recommendation / Micro-Upsell card (Beehiiv/SparkLoop/digital product) between email capture and affiliate redirect.
7. **Live Auto-Generated Media Kit (`/mediakit`) + Format DNA Cloner** *(Affiliates & Research)* — Shareable live Media Kit & Rate Card (with usage rights $+25\text{--}75\%$ and exclusivity $+50\text{--}200\%$ calculators) + URL-to-Format-DNA extraction into SelfMem.
8. **Anti-Frustration Render & Caption Guarantees** *(Studio & FFmpeg Worker)* — Baked-Subtitle Collision Detector (prevents double captions), pre-flight cloud cost badge before paid API calls, and automated post-render verification (exact resolution/aspect ratio, A/V sync drift check, measured integrated LUFS & true peak).

**Cleanly Deferred to V2.1 (Interfaces & Foundations Built in Core V2):**
- **Buying-Intent Comment Inbox + Draft/Rule Engine** ships in Core V2; live Meta/TikTok Graph API auto-DM webhook posting daemon ships in V2.1.
- **`RenderEngine` Plugin Interface** ships in Core V2; custom Remotion animated motion-graphic templates ship in V2.1.

---

## 3. V1-to-V2 Lossless Parity Matrix (All 61 V1 Features)

Every single feature from the V1 Complete Feature Atlas (`f01`–`f61`) maps cleanly into V2's 9 workspaces with zero duplication:

| # | V2 Workspace | Simple Mode? | Sub-Views | Absorbed V1 Feature IDs |
| :--- | :--- | :---: | :--- | :--- |
| **1** | **Command Dashboard** | Yes | `Command` · `Pipeline` · `Money & Affiliates` · `Split-Test Lab` · `AI Brain` | `f01`, `f02`, `f03`, `f04`, `f06` |
| **2** | **Research & Intel** | Yes | `Commander Deck (Cards/Board/Matrix)` · `Gap & Rival Radar` · `Format DNA` · `Audience & Comments` · `Trends, News & Crawler` | `f07`, `f08`, `f09`, `f10`, `f11`, `f14`, `f43`, `f54`, `f55`, `f56` |
| **3** | **Content Studio** | Yes | `Media Bin & QA` · `9:16 Cut Studio (NLE)` · `Carousel Builder (4:5)` · `VOD Slicer` · `Faceless & 10m+ Long-Form` · `Templates & Asset Alignment` | `f05`, `f12`, `f13`, `f16`, `f17`, `f18`, `f19`, `f20`, `f21`, `f22`, `f23`, `f24`, `f37`, `f57` |
| **4** | **Media & AI Lab** | No | `Asset Vault & Discovery` · `Voiceover & Audio DSP` · `Image/Video/Music Gen` · `Live Voice Producer` | `f15`, `f25`, `f26`, `f27`, `f28`, `f29`, `f30` |
| **5** | **Affiliates & Funnels** | Yes | `Offer Vault (Recurring / Trend / Bounties)` · `Link Cloaker (/go)` · `Hosted Bridge Pages (/lp)` · `Email Sequences` · `Sponsors & Media Kit` | `f31`, `f32`, `f33`, `f35`, `f36`, `f58` |
| **6** | **Split-Test & ROI Lab** | Yes | `Clip & Trial Reel A/B` · `Funnel & Email Bandits` · `Attribution Sankey` · `30d MA Velocity & 90d Forecast` · `24x7 Heatmap` · `Sponsor Health` | `f34`, `f38`, `f39`, `f40`, `f41`, `f42`, `f45`, `f53` |
| **7** | **Publish & Fleet** | No | `Publish Queue & Calendar` · `Auto-Syndication & Pre-Flight` · `12-Platform Expansion` · `Channel Fleet` | `f44`, `f48`, `f59` |
| **8** | **AI Brain & Training** | No | `12-Stage Missions` · `SelfMem Playbook Rules` · `Swipe File & Feedback` · `Scheduled Learning` · `Brand Voice` | `f46` + upgraded `f04` |
| **9** | **System, Backups & Academy** | No | `Compute & Local LM Studio` · `Discord/Telegram/WhatsApp` · `Backups & Snapshots` · `Security & API Vault` · `GitOps & MCP` · `20-Ch Academy` | `f47`, `f49`, `f50`, `f51`, `f52`, `f60`, `f61` |

### Mandatory V1 Bugs & Structural Flaws Fixed in V2
1. **API Response Shape Mismatch (`App.tsx`):** V1 `handleCreateClipFromFinding` and `handleCreateCounterClip` looked for `data.clip` while `POST /api/clips` returned the clip at the root. V2 standardizes all endpoints on typed Zod envelopes `{ ok: true, data: ... }`.
2. **Broken Toasts:** Fix `data.hookFormula` $\rightarrow$ `data.hookMechanic` (Competitor Spy) and `data.hookGrade?.overallScore` $\rightarrow$ `data.grade.overallScore` (Hook Grader).
3. **Unauthenticated API & Ephemeral Sessions:** Protect every `/api/*` route with persistent DB-backed session/Bearer auth middleware and persist `SESSION_SECRET` + `VAULT_MASTER_KEY` in `.env`.
4. **Flat-File Race Condition:** Replace synchronous `fs.writeFileSync("data/workspace.json")` with transactional SQLite WAL via Drizzle ORM.
5. **Mocked Mission Stages & Fabricated Dashboard Curves:** Replace mocked `translate`, `review`, `optimize`, `monitor`, and `learn` stages in `executeSingleMissionStage` with real tool invocations, and replace hardcoded dashboard multipliers (`0.72x`–`1.58x`) with real `attribution_events` + explicit `Live Data | Forecast Simulation` mode.
6. **5.5s Silent WebM Export:** Replace with real full-length local FFmpeg NVENC/CPU audio-muxed MP4 export via the async job queue.
7. **Monolith Decomposition:** Eliminate `server.ts` (395 KB), `App.tsx` (133 KB), and `VerticalStudioView.tsx` (152 KB) by enforcing clean modular domain folders.

---

## 4. Target Modular Directory Contract

```text
E:\Key\Projects\ClipForge\AG\
├── docs/
│   ├── CLIPSTUDIO_V2_BLUEPRINT.md
│   └── ANTIGRAVITY_8_PHASE_PROMPTS.md
├── drizzle.config.ts
├── litestream.yml                      # Continuous SQLite WAL -> Cloudflare R2 sync
├── docker-compose.vps.yml              # Phase 2 Ubuntu VPS deployment (hydrates from R2)
├── scripts/
│   ├── mcp-server.mjs                  # ~24-tool MCP JSON-RPC server sharing AI Tool Registry
│   ├── run-clipper.mjs                 # Headless CLI/GHA worker using shared services
│   └── windows-worker.ps1              # Windows PC GPU FFmpeg + LM Studio local worker
├── src/
│   ├── shared/
│   │   ├── types/                      # Domain-split TS types (clips, research, affiliates, funnels, experiments, brain, system)
│   │   └── schemas/                    # Zod schemas for all API requests, tool inputs & config
│   ├── server/
│   │   ├── index.ts                    # Lean Express + WS + Vite/static bootstrap (<150 lines)
│   │   ├── db/
│   │   │   ├── client.ts               # better-sqlite3 WAL connection + pragmas
│   │   │   ├── schema.ts               # 22-table Drizzle ORM schema
│   │   │   ├── migrate.ts              # Auto-migration runner
│   │   │   └── importV1.ts             # Idempotent migrator for data/workspace.json & pipeline.config.json
│   │   ├── middleware/
│   │   │   ├── auth.ts                 # Session cookie + scoped Bearer token guard
│   │   │   ├── rateLimit.ts            # Login, public /lp opt-in & webhook rate limits
│   │   │   └── validate.ts             # Zod request validator + consistent error envelope
│   │   ├── jobs/
│   │   │   ├── queue.ts                # SQLite-backed job queue with retry backoff & concurrency
│   │   │   └── scheduler.ts            # Persistent cron scheduler (crawlers, learning cycles, email drips, backups)
│   │   ├── ai/
│   │   │   ├── router.ts               # 5-tier Compute Router (Manual / LM Studio / Flash-Lite / Hydrogen / Flagship) + spend cap
│   │   │   ├── toolRegistry.ts         # Single source of truth for ~24 tools (Copilot, Missions, Remote Bot, MCP)
│   │   │   ├── selfMem.ts              # Auditable Playbook CRUD + prompt compiler (winners + anti-patterns)
│   │   │   └── reflection.ts           # Bounded 2-pass Grounded Reflection critique loop
│   │   ├── render/
│   │   │   ├── types.ts                # Decoupled RenderEngine interface (FFmpeg now, Remotion V2.1 slot)
│   │   │   ├── ffmpegWorker.ts         # Safe execFile NVENC/x264 full-length muxer + post-render verifier
│   │   │   ├── audioDsp.ts             # Pure-TS ITU-R BS.1770 LUFS + -1.0 dBTP WAV mastering DSP (ported from V1)
│   │   │   └── carouselRenderer.ts     # 1080x1350 (4:5) multi-slide PNG/ZIP generator
│   │   └── modules/                    # 14 clean domain routers + services (target <350 lines/file)
│   │       ├── auth/                   # Users, persistent sessions, AES-256-GCM secrets_vault
│   │       ├── clips/                  # Media bin, QA, hooks, clip health, localization, review notes, Trial Reels
│   │       ├── vod/                    # VOD sessions, ClipAnything search, filler scrubber, montage
│   │       ├── studio/                 # TTS voiceover, FFmpeg render jobs, carousels, templates, asset alignment
│   │       ├── longform/               # Faceless builder + 10m+ script/chapters/VO/funnel graduation
│   │       ├── research/               # Commander signals, Gap/Rival scans, Format DNA, Sentiment, News, Crawler
│   │       ├── assets/                 # Public-domain/meme discovery, vault & auto-inject
│   │       ├── ai-lab/                 # Chat+Search, Live Voice WS, Image/Video/Transcribe/Music + cost estimator
│   │       ├── affiliates/             # Dual-track Offers + Bounties, /go/:slug cloaker, 3-layer attribution
│   │       ├── funnels/                # Hosted /lp/:slug opt-in pages, subscribers, email sequences, /mediakit
│   │       ├── experiments/            # Classic A/B + Thompson Sampling Bandits + Sankey/Velocity/Heatmap/Sponsor Health
│   │       ├── distribution/           # Publish queue, calendar, syndication rules, compliance guard, 12-platform expansion
│   │       ├── brain/                  # Copilot chat, 12-stage real missions, ASK/AUTO approval gates, SelfMem & Swipe File
│   │       └── system/                 # Compute routing, Discord/Telegram/WhatsApp bridge, backups/restore/MD export, GitOps
│   └── client/
│       ├── main.tsx
│       ├── App.tsx                     # Lean shell router (<150 lines)
│       ├── stores/                     # Zustand: uiStore, authStore, studioStore, copilotStore
│       ├── api/                        # Authenticated fetch client + domain TanStack Query hooks
│       ├── components/
│       │   ├── chrome/                 # StudioChrome primitives, DualRailSidebar, TopBar, CopilotDrawer, CommandBar
│       │   └── modals/                 # AuthModal, SecretsVaultModal, SettingsHotkeysModal, BackupRestoreModal
│       └── workspaces/
│           ├── dashboard/              # 5-Lens Command Dashboard (Command, Pipeline, Money, SplitTest, AiBrain)
│           ├── research/               # Unified Research & Intel hub
│           ├── studio/                 # Modular Cut Studio (SourceMonitor, ProgramCanvas, TimelineDock, InspectorPanels) + Carousel + VOD + LongForm + Templates
│           ├── media-lab/              # Asset Discovery Vault + 6-Tool Multimodal AI Lab
│           ├── affiliates/             # Offer Vault (Recurring/Trend/Bounties), Cloaker, Hosted Pages, Email Sequences, Media Kit
│           ├── experiments/            # Split-Test Lab, Bandits, Sankey, 30d MA Velocity, 90d Forecast, 24x7 Heatmap, Sponsor Health
│           ├── publish/                # Publish Desk, Calendar, Auto-Syndication, Compliance Guard, 12-Platform Expansion, Fleet
│           ├── brain/                  # 12-Stage Missions, SelfMem Playbook Editor, Swipe File, Feedback & Scheduled Learning
│           └── system/                 # Compute/LM Studio, Remote Ops, Backups/Snapshots, Security Vault, GitOps, 20-Ch Academy
```

---

## 5. Complete Relational Database Schema (22 Tables — SQLite WAL + Drizzle ORM)

All timestamps use ISO-8601 UTC strings (`TEXT`). Structured nested blobs use typed JSON columns (`TEXT` with Drizzle `{ mode: "json" }`). Pragmas on open: `journal_mode = WAL`, `synchronous = NORMAL`, `foreign_keys = ON`, `busy_timeout = 5000`.

### Group A: Identity, Vault & Governance
1. **`users`**: `id`, `email` (unique), `display_name`, `role` (`owner` | `editor`), `password_hash`, `password_salt`, `preferences_json` (default dashboard lens, UI mode, theme), `created_at`.
2. **`sessions`**: `id`, `user_id` (FK $\rightarrow$ `users`), `token_hash` (SHA-256 of cookie/bearer token), `scope` (`browser` | `mcp` | `worker`), `expires_at`, `last_seen_at`, `created_at`.
3. **`secrets_vault`**: `key_name` (PK, e.g. `GEMINI_API_KEY`, `RESEND_API_KEY`, `SMTP_PASS`, `DISCORD_WEBHOOK_URL`, `R2_SECRET_KEY`), `ciphertext_b64`, `iv_b64`, `auth_tag_b64`, `masked_preview`, `updated_at`.
4. **`audit_logs`**: `id`, `actor` (`user` | `copilot` | `mission` | `remote_bot` | `mcp` | `scheduler`), `action`, `entity_type`, `entity_id`, `status` (`executed` | `awaiting_approval` | `approved` | `rejected` | `failed`), `details_json`, `created_at`.
5. **`workspace_config`**: `key` (PK: `pipeline`, `hotkeys`, `slang_dictionary`, `channel_fleet`, `syndication_rules`, `brand_presets`, `compute_routing`, `remote_bridge`, `ai_director_policy`), `value_json`, `updated_at`.

### Group B: Content, Studio & Production
6. **`clips`**: `id`, `content_format` (`short_video` | `carousel_4x5` | `long_form`), `source_platform`, `source_url`, `title`, `game_category`, `niche`, `streamer_name`, `streamer_handle`, `views`, `channel_baseline_views`, `outlier_multiplier`, `duration_sec`, `duplicate_cross_posts`, `gameplay_thumbnail`, `facecam_thumbnail`, `transcript`, `is_faceless`, `faceless_style`, `qa_status`, `qa_result_json`, `clip_health_json`, `hook_grade_json`, `layout_json`, `captions_json`, `carousel_slides_json`, `sfx_cues_json`, `broll_cues_json`, `hook_variants_json`, `localizations_json`, `active_locale`, `review_notes_json`, `seo_json`, `compliance_flags_json` (duration rule, Content ID >60s risk, ASA/FTC disclosure), `trial_reel_group_id`, `assigned_channel_id`, `publish_status`, `scheduled_for`, `published_at`, `published_metrics_json`, `created_at`, `updated_at`.
7. **`clip_media_assets`**: `id`, `clip_id` (nullable FK $\rightarrow$ `clips`), `asset_role` (`voiceover_wav` | `rendered_mp4` | `carousel_zip` | `vault_stock` | `vault_meme`), `title`, `file_path`, `source_url`, `license`, `niche`, `metadata_json` (measured LUFS, true peak dBTP, resolution, aspect verified, A/V sync ms), `created_at`.
8. **`vod_sessions`**: `id`, `title`, `streamer_name`, `streamer_handle`, `source_url`, `game_category`, `duration_sec`, `transcript`, `energy_series_json`, `moments_json`, `created_at`.
9. **`long_form_blueprints`**: `id`, `source_clip_id` (nullable FK $\rightarrow$ `clips`), `source_short_title`, `niche`, `long_form_title`, `target_duration_min`, `est_long_form_rpm_usd`, `chapters_json`, `full_script`, `shot_list_json`, `voiceover_asset_id`, `sponsor_slot_note`, `linked_offer_id`, `linked_lp_id`, `status` (`queued` | `scripting` | `in-production` | `published`), `created_at`, `updated_at`.
10. **`research_signals`**: `id`, `signal_type` (`trend_pulse` | `library_gap` | `competitor_gap` | `outlier_brief` | `competitor_alert` | `deep_finding` | `format_dna` | `industry_news` | `sentiment_snapshot`), `niche`, `title`, `source_name`, `source_url`, `score`, `est_rpm_usd`, `payload_json`, `pinned`, `status` (`active` | `promoted` | `dismissed`), `created_at`.

### Group C: Dual-Track Affiliates, Bounties, Funnels & Email
11. **`affiliate_offers`**: `id`, `partner_name`, `niche`, `track` (`evergreen_recurring` | `quick_trend` | `clipping_bounty`), `payout_model` (`monthly_recurring` | `yearly_recurring` | `lifetime_revshare` | `cpa_onetime` | `cpm_bounty`), `offer_hook`, `destination_url`, `commission_pct`, `cookie_days`, `est_epc_usd`, `est_12m_ltv_usd`, `est_lifetime_ltv_usd`, `trend_decay_hours`, `coupon_code`, `amazon_asin`, `tiktok_shop_sku`, `bounty_pool_usd`, `bounty_cpm_usd`, `bounty_max_payout_usd`, `bounty_requirements_json`, `status` (`active` | `testing` | `paused` | `expired`), `created_at`.
12. **`cloaked_links`**: `id`, `slug` (unique, serves `/go/:slug`), `label`, `default_offer_id` (FK $\rightarrow$ `affiliate_offers`), `default_lp_id` (nullable FK $\rightarrow$ `landing_pages`), `experiment_id` (nullable FK $\rightarrow$ `experiments` for Bandit/A-B splitting), `sub_id_template`, `active`, `created_at`.
13. **`landing_pages`**: `id`, `slug` (unique, serves `/lp/:slug`), `niche`, `headline`, `subheadline`, `lead_magnet_title`, `lead_magnet_url`, `cta_button_text`, `linked_offer_id` (nullable FK $\rightarrow$ `affiliate_offers`), `linked_sequence_id` (nullable FK $\rightarrow$ `email_sequences`), `post_optin_slot_json` (`enabled`, `provider`: `beehiiv`|`sparkloop`|`upsell`, `embed_url`, `headline`, `est_cpa_usd`), `experiment_id` (nullable FK $\rightarrow$ `experiments`), `disclosure_text`, `active`, `created_at`.
14. **`subscribers`**: `id`, `email` (unique), `first_name`, `source_clip_id`, `source_link_id`, `source_lp_id`, `tags_json`, `status` (`active` | `unsubscribed` | `bounced`), `unsubscribe_token`, `created_at`.
15. **`email_sequences` / `email_steps` / `email_deliveries`**:
    - `email_sequences`: `id`, `name`, `niche`, `trigger_lp_id`, `linked_offer_id`, `active`, `created_at`.
    - `email_steps`: `id`, `sequence_id` (FK), `step_order`, `delay_hours`, `subject_a`, `subject_b`, `body_markdown`, `cta_link_id`, `experiment_id`.
    - `email_deliveries`: `id`, `subscriber_id` (FK), `step_id` (FK), `variant_key` (`A` | `B`), `transport` (`sandbox` | `smtp` | `resend` | `brevo`), `status` (`queued` | `sent` | `sandbox_logged` | `failed`), `rendered_html`, `opened_at`, `clicked_at`, `sent_at`.
16. **`sponsors_and_mediakit`**: `id`, `record_type` (`sponsor_deal` | `media_kit_profile`), `brand`, `niche`, `deal_model`, `spend_usd`, `est_monthly_usd`, `avg_30d_roi_pct`, `cta_hook`, `status`, `mediakit_config_json` (usage rights multiplier, exclusivity multiplier, public slug `/mediakit`, featured stats), `updated_at`.

### Group D: Hybrid Split Testing, Real Attribution & SelfMem Brain
17. **`experiments` & `experiment_arms`**:
    - `experiments`: `id`, `name`, `stage` (`hook` | `trial_reel` | `cta_placement` | `landing_page` | `cloaked_link` | `email_subject`), `strategy` (`classic_ab` | `thompson_bandit`), `niche`, `status` (`running` | `winner_locked` | `paused`), `winner_arm_id`, `confidence_pct`, `promoted_rule_id`, `created_at`.
    - `experiment_arms`: `id`, `experiment_id` (FK), `label`, `payload_json`, `alpha` (default `1.0`), `beta` (default `1.0`), `traffic_weight_pct`, `impressions`, `conversions`, `revenue_usd`, `retention_pct`.
18. **`attribution_events`** *(Immutable Real Event Ledger)*: `id`, `event_type` (`video_stat_sync` | `link_click` | `lp_view` | `email_optin` | `email_click` | `conversion_initial` | `conversion_renewal` | `conversion_clawback` | `coupon_redeem` | `bounty_payout` | `commerce_tag_click`), `clip_id`, `offer_id`, `link_id`, `lp_id`, `experiment_id`, `arm_id`, `subscriber_id`, `platform`, `sub_id_raw`, `amount_usd`, `is_recurring`, `is_simulated` (boolean — strict separation between Live Data & Forecast Simulation), `metadata_json`, `occurred_at`.
19. **`playbook_rules`** *(SelfMem Auditable Memory)*: `id`, `domain` (`hook` | `template` | `voiceover` | `caption` | `cta_placement` | `landing_page` | `email_subject` | `affiliate_offer` | `posting_slot` | `carousel`), `niche`, `platform`, `rule_text`, `is_anti_pattern` (boolean), `confidence_score`, `sample_size`, `lift_pct`, `status` (`hypothesis` | `testing` | `proven_winner` | `retired_fatigued`), `rationale`, `supersedes_id`, `created_at`, `updated_at`.
20. **`training_feedback`**: `id`, `entry_type` (`thumbs_up` | `thumbs_down` | `swipe_file` | `buying_intent_comment`), `domain`, `niche`, `source_ref_id`, `content_text`, `user_note`, `draft_reply`, `processed_into_rule_id`, `created_at`.
21. **`missions` & `approval_gates`**:
    - `missions`: `id`, `prompt`, `niche_focus`, `autonomy_mode` (`walkthrough` | `approval-gates` | `full-auto`), `schedule_cadence`, `status`, `current_stage_index`, `ideas_json`, `selected_idea_id`, `active_clip_id`, `stages_json`, `learned_updates_json`, `created_at`, `updated_at`.
    - `approval_gates`: `id`, `mission_id` (nullable FK), `copilot_thread_id`, `tool_name`, `tool_args_json`, `preview_summary`, `est_cost_usd`, `status` (`pending` | `approved` | `edited_approved` | `rejected`), `resolved_at`, `created_at`.
22. **`jobs` & `backups_manifest`**:
    - `jobs`: `id`, `job_type` (`ffmpeg_render` | `carousel_render` | `tts_master` | `email_send` | `knowledge_crawl` | `self_learn_cycle` | `backup_snapshot`), `payload_json`, `status` (`queued` | `running` | `completed` | `failed`), `attempts`, `max_attempts`, `run_after`, `result_json`, `error_message`, `created_at`, `updated_at`.
    - `backups_manifest`: `id`, `backup_type` (`local_sqlite` | `litestream_r2` | `markdown_export`), `file_path`, `size_bytes`, `sha256`, `notes`, `created_at`.

---

## 6. Unified AI Brain, SelfMem & 24-Tool Registry

One centralized `toolRegistry.ts` powers the **Copilot Drawer**, **12-Stage Missions**, **Discord/Telegram Slash Commands**, and **`scripts/mcp-server.mjs`**. Every tool declares `name`, `description`, `zodSchema`, `gatePolicy` (`auto` | `ask`), and `estCostUsd`.

### Unified Tool Catalog
- **Research (`AUTO`):** `scan_trends`, `scan_library_gaps`, `scan_competitor_gaps`, `extract_format_dna`, `run_deep_research`, `scrape_comment_sentiment`, `crawl_knowledge_feeds`.
- **Production (`AUTO` drafts / `ASK` paid media):** `create_clip_draft`, `audit_clip_qa_dmca`, `grade_clip_hook`, `generate_trial_reel_hooks`, `translate_clip`, `generate_tts_voiceover`, `build_carousel_slides`, `build_faceless_short`, `graduate_to_long_form`, `queue_ffmpeg_render`, `align_broll_assets`.
- **Affiliates, Funnels & Email (`AUTO` drafts / `ASK` live publish):** `create_affiliate_offer`, `create_cloaked_link`, `draft_landing_page`, `publish_landing_page` (`ASK`), `draft_email_sequence`, `send_email_broadcast` (`ASK`), `log_conversion_event`.
- **Experiments, Publish & Brain (`ASK` for live publish / rule promotion):** `create_experiment`, `promote_experiment_winner` (`ASK`), `schedule_clip_publish` (`ASK`), `manage_playbook_rule` (`add`/`replace`/`merge`/`demote`/`delete`), `create_backup_snapshot`.

### SelfMem Prompt Compilation & Grounded Reflection
1. Before any content/funnel/email generation call, `selfMem.compileContext(domain, niche, platform)` fetches the top 6 `proven_winner` rules + top 4 `is_anti_pattern` rules sorted by `confidence_score * log(sample_size + 1)` and injects them into the system prompt.
2. **Bounded 2-Pass Reflection:** Pass 1 drafts the output; Pass 2 runs a fast critique (using local LM Studio or Flash-Lite) checking adherence to Playbook Rules, platform compliance (duration, disclosure, baked-subtitle safety), and hook punch, returning `{ finalOutput, critiqueNotes, rulesApplied }`.

---

## 7. Security, Backups & Public/Private Route Architecture

### Route Separation
- **Public Routes (No Auth, Rate-Limited):**
  - `GET /go/:slug` $\rightarrow$ Logs real `link_click` in `attribution_events`, selects arm if Bandit/A-B is attached, interpolates sub-IDs, `302` redirects.
  - `GET /lp/:slug` $\rightarrow$ Serves fast mobile-first HTML bridge page, logs `lp_view`.
  - `POST /api/public/optin/:slug` $\rightarrow$ Validates email, saves `subscriber`, logs `email_optin`, queues Day-0 `email_deliveries` job, returns Post-Opt-In Instant Monetization card + affiliate redirect URL.
  - `GET /mediakit` $\rightarrow$ Serves public auto-generated Media Kit & Rate Card.
  - `POST /api/webhooks/postback/:network` $\rightarrow$ Verifies HMAC signature or per-network secret token, records `conversion_initial` / `conversion_renewal` / `conversion_clawback`.
- **Auth Routes:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- **Protected Routes:** Every other `/api/*` endpoint requires a valid DB-backed session cookie or scoped Bearer token (`401 Unauthorized` otherwise).

### Backup & Recovery Engine (3-2-1)
- **Continuous Offsite:** `litestream.yml` streams `data/clipstudio.db` WAL to Cloudflare R2 (`1s` sync) with point-in-time restore.
- **Local Atomic Snapshots:** Daily + pre-migration `VACUUM INTO 'data/backups/clipstudio_YYYYMMDD_HHMMSS.db'` (retains 7 daily, 4 weekly) + 1-click **Create Snapshot / Restore** in *System $\rightarrow$ Backups*.
- **Markdown Knowledge Export:** Daily automated export of `playbook_rules`, `training_feedback` (Swipe File), `affiliate_offers`, and `missions` into `data/exports/markdown/` for Obsidian, Git, or Gemini Notebook ingestion.

---

## 8. UI & Design System Contract

- **Theme:** Broadcast Studio Dark (`#080A0F` chassis, `#0E1117` canvas, `#151922` surface, `#252C3B` border) + clean Light mode parity. Accent: `#E1392B` Tally Crimson; Positive ROI: `#10B981` Emerald; Warning: `#F59E0B` Amber.
- **Typography:** `Bricolage Grotesque` (headings), `DM Sans` (UI body), `JetBrains Mono` with `tabular-nums` (all metrics, timestamps, LUFS, EPC/LTV).
- **5 Main Dashboard Lenses (`Command Dashboard`):**
  1. **Command:** 4-KPI strip + Action Inbox (`ASK` approvals, `+15%` ROI surges, Rival Triggers, Sponsor Burn alerts) + Today's Pulse.
  2. **Pipeline:** Full-width `Cards | Board | Table | Calendar` switcher for Shorts, Carousels, and 10m+ Long-Form.
  3. **Money & Affiliates:** Side-by-side **Evergreen Recurring/Lifetime MRR & LTV** vs. **Quick-Trend CPA & Clipping Bounties** + live `/go` & `/lp` telemetry + mini-Sankey.
  4. **Split-Test Lab:** Live Hook A/B, Trial Reels, Landing Page Bandits, Link Splitters & Email Subject Tests with real-time traffic weights and 1-click *Promote Winner to Playbook*.
  5. **AI Brain:** Recent SelfMem rule changes (`Added`/`Promoted`/`Demoted`), active 12-stage Mission progress, Swipe File inbox, and Local LM Studio / Backup health.
- **Persistent Right-Rail Copilot Drawer (`Cmd+J`):** Collapsible 380px drawer on every screen, displaying active screen/entity context, `Guide Me` vs. `Just Do It` mode switch, inline `Approve / Edit / Reject` cards for `ASK` gates, and inline 👍/👎 Playbook training buttons.