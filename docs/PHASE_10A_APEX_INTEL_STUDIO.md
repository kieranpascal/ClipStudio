# ClipStudio V2 — Phase 10A (Apex Delta 1): Deep Intelligence, Causal Brain, FFmpeg Psychoacoustic Studio & $0 Motion Lab

**Status:** Complete & Verified  
**Migration:** `0006_phase10a_intel_psychoacoustics` (`rival_monetization_profiles`, `studio_telemetry_scans`)  
**Stack Locks Preserved:** `vite ^7.3.8`, `@vitejs/plugin-react ^5.2.0`, `zod ^4.3.0`, `resolveDataDir()`, `CLIPSTUDIO_SKIP_V1_IMPORT`, `isRequestHttps`

---

## 1. Delivered Capabilities (Zero-Overlap Delta Over Phase 9B.5)

1. **Dashboard & Research Deep Intelligence (`briefingService.ts`, `evMatrixService.ts`, `rivalXrayService.ts`, `crossNicheService.ts`):**
   - **60-Second Morning CEO Briefing & Portfolio Capital Allocator (`GET /api/revenue/briefing`):** Synthesizes pending `ASK` gates, Watchdog alerts, top 3 EV Matrix plays, and Money Daemon status, while ranking niches by real SQLite attributed revenue per production hour (`scale_up` | `hold` | `cut_dead_weight`).
   - **Opportunity Half-Life & Decay Clock (`evMatrixService.ts`):** Adds `decayHalfLifeHours`, `peakWindowRemainingHours`, `productionLeadHours`, `decayPenaltyMultiplier`, and `windowStatus` (`prime_window` | `closing_fast` | `expired_skip`) directly onto EV Matrix pairings so expiring trends are automatically penalized before production starts.
   - **Competitor Monetization X-Ray (`GET/POST /api/research/rival-xray`):** Extracts SaaS affiliates, Amazon/TikTok Shop tags, Comment-to-DM keywords, sponsor brands, and revenue models into `rival_monetization_profiles` with strict `assertStrictPublicDestinationUrl()` SSRF validation.
   - **Cross-Niche Structural DNA Transfer (`POST /api/research/cross-niche-transfer`):** Ports high-performing Format DNA or Playbook Rules across niches via Hybrid AI Router + SelfMem, with 1-click Save to Playbook or Create Clip.

2. **Causal AI Brain & Red-Team Pre-Mortem (`causalCreditService.ts`, `redTeamService.ts`, `playbookPacksService.ts`):**
   - **Causal Rule Credit Assignment (`GET /api/brain/causal-credit`, `POST /api/brain/causal-credit/sync`):** Computes Shapley-style marginal lift across `hook`, `template`, `affiliate_offer`, `posting_slot`, and `cta_placement` rules by comparing present vs. absent performance across SQLite `clips` & `attribution_events` and de-confounding domain peer overlap.
   - **Adversarial Red-Team Pre-Mortem (`POST /api/brain/red-team` + optional `runPreMortem` on `POST /api/brain/missions/start` & `POST /api/daemon/run-now`):** Critiques any `missionId`, `clipId`, or draft brief from a hostile skeptic perspective across retention cliffs, monetization bridges, trend decay, and ASA/FTC compliance hazards.
   - **1-Click Business-Model Playbook Packs (`GET /api/brain/playbook/packs`, `POST /api/brain/playbook/install-pack`):** Idempotently installs starter rule packs (`recurring_saas_affiliate`, `clipping_bounties`, `ugc_brand_deals`) into SelfMem `playbook_rules` with `audit_logs`.

3. **FFmpeg Psychoacoustic Studio & $0 Procedural Motion Lab (`psychoacousticScanner.ts`, `firstFrameAudit.ts`, `motionCardSynth.ts`, `beatMatcherService.ts`):**
   - **Real FFmpeg Psychoacoustic Scanner & First-Frame Scroll-Stop Audit (`POST /api/studio/clips/:id/psychoacoustic-scan`, `GET /api/studio/clips/:id/telemetry`):** Runs `silencedetect=noise=-35dB:d=0.4`, `astats`, `select='gt(scene,0.35)'`, and `signalstats` at `t=0.0s`/`0.5s` via safe `execFile` argument arrays to output a Dead-Zone Cut List, `pacingScore`, `firstFrameContrastScore`, and `firstFrameLegibilityVerdict` into `studio_telemetry_scans`.
   - **$0 Local Procedural Motion-Card Synthesizer (`POST /api/ai-lab/motion-cards/generate`):** Compiles 1080×1920 kinetic MP4 cards (`payout_receipt`, `stat_counter`, `imessage_bubble`, `vs_comparison`) locally via FFmpeg `drawbox` + `libass` + chime audio at `$0` cloud cost, verifies via `ffprobe`, and persists into `clip_media_assets` playable via HTTP Range `206` `/api/studio/media/:assetId/stream`.
   - **Semantic Beat-to-B-Roll Emotional Arc Matcher (`POST /api/assets/match-beats`):** Scores 3-second script beats by emotional polarity (`tension` | `proof` | `curiosity` | `payoff`), pairs Asset Vault visuals, and supports 1-click cue injection into Cut Studio.

4. **Unified AI Tools & UI Integration (`apexIntelTools.ts` + 7 Modular UI Panels):**
   - Registered 6 new `AUTO` (`$0`) tools in `toolRegistry.ts`: `run_morning_briefing`, `run_rival_monetization_xray`, `compute_causal_credit`, `run_red_team_premortem`, `run_psychoacoustic_scan`, `synthesize_motion_card`.
   - Integrated cleanly into Dashboard Command Lens, Affiliates EV Matrix, Research Gap & Rival Radar, Brain Playbook & Missions, Cut Studio Inspector, and Media & AI Lab.
