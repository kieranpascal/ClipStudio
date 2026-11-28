import type { JobType, ScheduledJobInfo } from "../../shared/types";
import { jobQueue, type JobQueue } from "./queue";

interface ScheduleDefinition {
  id: string;
  jobType: JobType;
  intervalMs: number;
  enabled: boolean;
  description: string;
  lastEnqueuedAt: number | null;
}

export class JobScheduler {
  private timer: NodeJS.Timeout | null = null;
  private readonly definitions: ScheduleDefinition[] = [
    {
      id: "sched_knowledge_crawl",
      jobType: "knowledge_crawl",
      intervalMs: 6 * 60 * 60 * 1000,
      enabled: true,
      description: "Periodic creator & changelog knowledge crawler",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_self_learn",
      jobType: "self_learn_cycle",
      intervalMs: 12 * 60 * 60 * 1000,
      enabled: true,
      description: "SelfMem playbook synthesis & hypothesis review",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_email_drip",
      jobType: "email_send",
      intervalMs: 15 * 60 * 1000,
      enabled: true,
      description: "Queued email sequence drip dispatcher",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_backup_snapshot",
      jobType: "backup_snapshot",
      intervalMs: 24 * 60 * 60 * 1000,
      enabled: true,
      description: "Daily SQLite VACUUM INTO snapshot & Markdown export",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_money_daemon",
      jobType: "money_daemon_cycle",
      intervalMs: 24 * 60 * 60 * 1000,
      enabled: false,
      description: "Scheduled Money-Backward EV autopilot cycle",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_revenue_watchdog",
      jobType: "revenue_watchdog",
      intervalMs: 6 * 60 * 60 * 1000,
      enabled: true,
      description: "Revenue leak watchdog & automatic /go failover audit",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_offer_ladder_pivot",
      jobType: "offer_ladder_pivot_check",
      intervalMs: 6 * 60 * 60 * 1000,
      enabled: true,
      description: "Offer ladder Day-4 no-click downsell pivot check",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_wave_cascade_tick",
      jobType: "wave_cascade_tick",
      intervalMs: 30 * 60 * 1000,
      enabled: true,
      description: "Automated Wave Cascade velocity evaluator & ASK-gated next-wave preparer",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_channel_sentinel_scan",
      jobType: "channel_sentinel_scan",
      intervalMs: 4 * 60 * 60 * 1000,
      enabled: true,
      description: "Periodic fleet channel shadowban sentinel scan & 0.5x auto-throttle",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_omnibus_ingest",
      jobType: "omnibus_ingest_cycle",
      intervalMs: 4 * 60 * 60 * 1000,
      enabled: true,
      description: "Multi-source data bus ingestion & narrative convergence clustering",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_policy_radar",
      jobType: "policy_radar_scan",
      intervalMs: 12 * 60 * 60 * 1000,
      enabled: true,
      description: "Platform algorithm & compliance policy radar scan",
      lastEnqueuedAt: null,
    },
    {
      id: "sched_intelligence_briefing",
      jobType: "intelligence_briefing_cycle",
      intervalMs: 24 * 60 * 60 * 1000,
      enabled: true,
      description: "Daily Markdown + audio intelligence briefing export",
      lastEnqueuedAt: null,
    },
  ];

  constructor(private readonly queue: JobQueue = jobQueue) {}

  setJobInterval(jobType: JobType, intervalMs: number | null): void {
    const def = this.definitions.find((d) => d.jobType === jobType);
    if (!def) return;
    if (intervalMs === null || intervalMs <= 0) {
      def.enabled = false;
      return;
    }
    def.enabled = true;
    def.intervalMs = intervalMs;
  }

  start(): void {
    if (this.timer) return;
    const now = Date.now();
    for (const def of this.definitions) {
      if (def.lastEnqueuedAt === null) {
        def.lastEnqueuedAt = now;
      }
    }
    this.timer = setInterval(() => {
      this.tick();
    }, 60_000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  tick(nowMs = Date.now()): number {
    let enqueued = 0;
    for (const def of this.definitions) {
      if (!def.enabled) continue;
      const last = def.lastEnqueuedAt ?? nowMs;
      if (nowMs - last >= def.intervalMs) {
        this.queue.enqueue({
          jobType: def.jobType,
          payload: { scheduledBy: def.id, triggeredAt: new Date(nowMs).toISOString() },
        });
        def.lastEnqueuedAt = nowMs;
        enqueued += 1;
      }
    }
    return enqueued;
  }

  getStatus(): { running: boolean; schedules: ScheduledJobInfo[] } {
    const now = Date.now();
    return {
      running: Boolean(this.timer),
      schedules: this.definitions.map((def) => {
        const lastMs = def.lastEnqueuedAt ?? now;
        return {
          id: def.id,
          jobType: def.jobType,
          intervalMs: def.intervalMs,
          description: def.description,
          lastEnqueuedAt: def.lastEnqueuedAt
            ? new Date(def.lastEnqueuedAt).toISOString()
            : null,
          nextRunAt: new Date(lastMs + def.intervalMs).toISOString(),
        };
      }),
    };
  }
}

export const jobScheduler = new JobScheduler();
