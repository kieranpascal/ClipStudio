import { z } from "zod";

export const workspaceConfigKeySchema = z.enum([
  "pipeline",
  "hotkeys",
  "slang_dictionary",
  "channel_fleet",
  "syndication_rules",
  "brand_presets",
  "compute_routing",
  "remote_bridge",
  "ai_director_policy",
  "email_settings",
  "studio_compliance_defaults",
  "roi_compute_policy",
]);

export const workspaceConfigPutSchema = z.object({
  value: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]),
});

export const enqueueJobSchema = z.object({
  jobType: z.enum([
    "video_render",
    "ffmpeg_render",
    "carousel_render",
    "tts_master",
    "email_send",
    "email_drip_send",
    "knowledge_crawl",
    "self_learn_cycle",
    "backup_snapshot",
    "offer_ladder_pivot_check",
    "wave_cascade_tick",
    "channel_sentinel_scan",
  ]),
  payload: z.record(z.string(), z.unknown()).optional(),
  maxAttempts: z.number().int().min(1).max(10).optional().default(3),
  runAfter: z.string().datetime().optional(),
});
