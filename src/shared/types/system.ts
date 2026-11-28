export type JobType =
  | "video_render"
  | "ffmpeg_render"
  | "carousel_render"
  | "tts_master"
  | "email_send"
  | "email_drip_send"
  | "knowledge_crawl"
  | "self_learn_cycle"
  | "backup_snapshot"
  | "money_daemon_cycle"
  | "revenue_watchdog"
  | "offer_ladder_pivot_check"
  | "wave_cascade_tick"
  | "channel_sentinel_scan"
  | "omnibus_ingest_cycle"
  | "policy_radar_scan"
  | "intelligence_briefing_cycle";

export type JobStatus = "queued" | "running" | "completed" | "failed";

export type BackupType = "local_sqlite" | "litestream_r2" | "markdown_export";

export type WorkspaceConfigKey =
  | "pipeline"
  | "hotkeys"
  | "slang_dictionary"
  | "channel_fleet"
  | "syndication_rules"
  | "brand_presets"
  | "compute_routing"
  | "remote_bridge"
  | "ai_director_policy"
  | "email_settings"
  | "studio_compliance_defaults"
  | "money_daemon_policy"
  | "watchdog_last_report"
  | "roi_compute_policy";

export interface JobRecord {
  id: string;
  jobType: JobType;
  payload: Record<string, unknown> | null;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAfter: string;
  result: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackupManifestRecord {
  id: string;
  backupType: BackupType;
  filePath: string;
  sizeBytes: number;
  sha256: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ScheduledJobInfo {
  id: string;
  jobType: JobType;
  intervalMs: number;
  description: string;
  lastEnqueuedAt: string | null;
  nextRunAt: string;
}

export interface SystemStats {
  sqliteWalMode: boolean;
  dbPath: string;
  counts: {
    clips: number;
    vodSessions: number;
    longFormBlueprints: number;
    researchSignals: number;
    affiliateOffers: number;
    landingPages: number;
    playbookRules: number;
    jobsQueued: number;
    jobsRunning: number;
    auditLogs: number;
    secretsStored: number;
  };
  scheduler: {
    running: boolean;
    schedules: ScheduledJobInfo[];
  };
}
