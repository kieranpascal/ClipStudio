# ClipStudio V2 — Phase 10C (APEX 3): Conversion Machines, Comment-to-DM, Watchdog & Contextual Bandits Deepening

**Status:** Complete & Verified  
**Migration:** `0009_phase10c_conversion_deepening` (`dm_trigger_variants`, `watchdog_probe_logs`, `upsell_trigger_events`, plus split-test/CTR columns on `lead_magnets`)  
**Stack Locks Preserved:** `vite ^7.3.8`, `@vitejs/plugin-react ^5.2.0`, `zod ^4.3.0`, `resolveDataDir()`, `CLIPSTUDIO_SKIP_V1_IMPORT`, `isRequestHttps`

---

## 1. Delivered Capabilities (Zero-Overlap Deepening of Workspaces 5 & 6)

1. **Database Migration (`src/server/db/migrationsPhase10c.ts` + `src/server/db/schema/conversionApex.ts`):**
   - Added `dm_trigger_variants` (`id`, `trigger_id`, `label`, `dm_message_body`, `cta_path`, `exposures`, `conversions`, `revenue_usd`, `active`, `created_at`).
   - Added `watchdog_probe_logs` (`id`, `entity_type`, `entity_id`, `target_url`, `http_status`, `latency_ms`, `health_verdict`, `auto_healed`, `checked_at`).
   - Added `upsell_trigger_events` (`id`, `ladder_id`, `subscriber_id`, `trigger_event_type`, `routed_offer_id`, `delivery_id`, `status`, `created_at`).
   - Extended `lead_magnets` with `experiment_id`, `headline_variant_b`, `cta_variant_b`, and `cta_clicks_count`.

2. **Comment-to-DM & `/lm` Lead-Magnet Contextual Bandits (`dmVariantBanditService.ts`, `leadMagnetBanditService.ts`):**
   - **Multi-Variant DM Reply Testing (`GET/POST /api/revenue/dm-triggers/:id/variants`, `PATCH/DELETE .../variants/:variantId`, `POST .../record-conversion`):** `matchIncomingComment()` selects active DM reply variants via hierarchical Thompson Sampling (`platform:geo:device` slices in `contextual_bandit_slices`), increments `exposures`, embeds `&dmv=` into tracked URLs, and attributes downstream `/go` clicks and S2S/manual conversions back to the winning variant.
   - **`/lm/:slug` Split-Testing & Attribution (`PATCH /api/revenue/lead-magnets/:id/split-test`, `GET /api/revenue/lead-magnets/analytics`, `GET /lm/:slug/cta`):** Logs `lm_view` and `lm_cta_click` events into `attribution_events` (`isSimulated = false`) and forwards `&lm_slug=` into `/go` attribution so Split-Test & ROI Lab quantifies exact `/lm -> /go` conversion lift and Variant A vs B CTR.

3. **Automated Watchdog Probe & 1-Click "Auto-Heal Revenue Leak" (`watchdogProbeService.ts`, `watchdogAutoHealService.ts`):**
   - **SSRF-Guarded Destination Probe (`POST /api/revenue/watchdog/probe`, `GET /api/revenue/watchdog/probes`):** Rejects private, loopback, credentialed, or metadata URLs via `assertStrictPublicDestinationUrl()` + DNS private-IP verification (`400 UNSAFE_URL`), supports deterministic `dryRun` mode for tests, and writes historical checks into `watchdog_probe_logs`.
   - **1-Click Auto-Heal (`POST /api/revenue/watchdog/auto-heal/:entityId`):** Enforces server-side `ASK` gate (`202 awaiting_approval`) when invoked autonomously via Copilot/Daemon/MCP, or executes on owner confirmation in UI — switching broken `/go/:slug` links, paused offers, or 100%-capped Clipping Bounties to the highest-EPC verified active fallback offer and recording `watchdog_auto_healed` in `audit_logs`.

4. **Full Offer Ladder Upsell + Downsell Engine & Conversion Diagnostics (`offerLadderUpsellService.ts`, `postConversionHookService.ts`, `conversionDiagnosticsService.ts`):**
   - **Post-Purchase Upsell Hooks:** S2S `conversion_initial` webhooks and `coupon_redeem` attributions automatically queue a `[Post-Purchase Upsell]` drip (Sandbox Preview Mode by default; `ASK`-gated if `liveSend=true`) and log `conversion_initial` into `upsell_trigger_events` alongside `no_click_downsell` Day-4 pivots.
   - **7-Stage Conversion Funnel Diagnostics (`GET /api/funnels/conversion-diagnostics`):** Computes end-to-end drop-off math (`DM Trigger -> /lm -> /lp -> Email Opt-In -> /go Click -> Upsell/Downsell -> Net Revenue`) with clickable Actionable Fix navigation buttons.

5. **Auto-Growing Registry, Living Pitch Deck & Unified AI Tools:**
   - Registered 4 live Phase 10C features (`p10c-01`–`p10c-04`) with custom Broadcast Studio SVG diagrams (`dm_bandit_lm`, `watchdog_autoheal`, `upsell_funnel_diag`), 2+ money-making use cases each, and interactive guide steps in `src/shared/registry/conversionApexFeatures.ts`, updating `Phase-10C` status to `completed` in `roadmapAndPlans.ts` and syncing into `/pitch` and Workspace 9 Interactive Training Center.
   - Registered 3 AI tools in `src/server/ai/tools/conversionApexTools.ts` (`manage_dm_variants`, `run_watchdog_auto_heal` [`ASK`], `get_conversion_funnel_diagnostics`).
   - Integrated modular UI panels into Workspaces 5 & 6 (`DmVariantBanditPicker.tsx`, `WatchdogProbeAutoHealBar.tsx`, `OfferLadderPanel.tsx`, `ConversionDiagnosticsStrip.tsx`, `ContextualBanditSlicesPanel.tsx`).
