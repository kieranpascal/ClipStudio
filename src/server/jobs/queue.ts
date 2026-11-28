import crypto from "node:crypto";
import { and, asc, desc, eq, lte } from "drizzle-orm";
import type { JobRecord, JobStatus, JobType } from "../../shared/types";
import { db as defaultDb, type ClipStudioDb } from "../db/client";
import { jobs } from "../db/schema";

export type JobHandler = (
  payload: Record<string, unknown>,
  job: JobRecord
) => Promise<Record<string, unknown> | void>;

function toJobRecord(row: typeof jobs.$inferSelect): JobRecord {
  return {
    id: row.id,
    jobType: row.jobType as JobType,
    payload: row.payloadJson ?? null,
    status: row.status as JobStatus,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    runAfter: row.runAfter,
    result: row.resultJson ?? null,
    errorMessage: row.errorMessage ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class JobQueue {
  private readonly handlers = new Map<JobType, JobHandler>();
  private timer: NodeJS.Timeout | null = null;
  private activeCount = 0;

  constructor(
    private readonly dbInstance: ClipStudioDb = defaultDb,
    private readonly concurrency = 2,
    private readonly pollIntervalMs = 2000
  ) {}

  registerHandler(jobType: JobType, handler: JobHandler): void {
    this.handlers.set(jobType, handler);
  }

  enqueue(input: {
    jobType: JobType;
    payload?: Record<string, unknown>;
    maxAttempts?: number;
    runAfter?: string;
  }): JobRecord {
    const now = new Date().toISOString();
    const id = `job_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

    this.dbInstance
      .insert(jobs)
      .values({
        id,
        jobType: input.jobType,
        payloadJson: input.payload ?? null,
        status: "queued",
        attempts: 0,
        maxAttempts: input.maxAttempts ?? 3,
        runAfter: input.runAfter ?? now,
        resultJson: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const row = this.dbInstance.select().from(jobs).where(eq(jobs.id, id)).get()!;
    return toJobRecord(row);
  }

  getJob(id: string): JobRecord | null {
    const row = this.dbInstance.select().from(jobs).where(eq(jobs.id, id)).get();
    return row ? toJobRecord(row) : null;
  }

  listJobs(limit = 50): JobRecord[] {
    return this.dbInstance
      .select()
      .from(jobs)
      .orderBy(desc(jobs.createdAt))
      .limit(limit)
      .all()
      .map(toJobRecord);
  }

  recoverStaleJobs(): number {
    const now = new Date().toISOString();
    const res = this.dbInstance
      .update(jobs)
      .set({ status: "queued", updatedAt: now })
      .where(eq(jobs.status, "running"))
      .run();
    return res.changes;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.pollIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async pollOnce(): Promise<number> {
    if (this.activeCount >= this.concurrency) return 0;

    const nowIso = new Date().toISOString();
    const availableSlots = this.concurrency - this.activeCount;
    const candidates = this.dbInstance
      .select()
      .from(jobs)
      .where(and(eq(jobs.status, "queued"), lte(jobs.runAfter, nowIso)))
      .orderBy(asc(jobs.runAfter))
      .limit(availableSlots)
      .all();

    let started = 0;
    for (const candidate of candidates) {
      if (this.activeCount >= this.concurrency) break;
      const claimed = this.claimJob(candidate.id, candidate.attempts + 1);
      if (!claimed) continue;
      started += 1;
      this.activeCount += 1;
      void this.executeJob(claimed).finally(() => {
        this.activeCount = Math.max(0, this.activeCount - 1);
      });
    }
    return started;
  }

  async flushDueOnce(jobType?: JobType, limit = 25): Promise<number> {
    const nowIso = new Date().toISOString();
    const whereClause = jobType
      ? and(eq(jobs.status, "queued"), eq(jobs.jobType, jobType), lte(jobs.runAfter, nowIso))
      : and(eq(jobs.status, "queued"), lte(jobs.runAfter, nowIso));

    const candidates = this.dbInstance
      .select()
      .from(jobs)
      .where(whereClause)
      .orderBy(asc(jobs.runAfter))
      .limit(limit)
      .all();

    let processed = 0;
    for (const candidate of candidates) {
      const claimed = this.claimJob(candidate.id, candidate.attempts + 1);
      if (!claimed) continue;
      await this.executeJob(claimed);
      processed += 1;
    }
    return processed;
  }

  private claimJob(id: string, nextAttempt: number): JobRecord | null {
    const now = new Date().toISOString();
    const res = this.dbInstance
      .update(jobs)
      .set({
        status: "running",
        attempts: nextAttempt,
        updatedAt: now,
      })
      .where(and(eq(jobs.id, id), eq(jobs.status, "queued")))
      .run();

    if (res.changes === 0) return null;
    return this.getJob(id);
  }

  private async executeJob(job: JobRecord): Promise<void> {
    const handler = this.handlers.get(job.jobType);
    const now = new Date().toISOString();

    if (!handler) {
      this.dbInstance
        .update(jobs)
        .set({
          status: "completed",
          resultJson: {
            skipped: true,
            reason: `Handler for ${job.jobType} is scheduled for a later V2 phase`,
          },
          updatedAt: now,
        })
        .where(eq(jobs.id, job.id))
        .run();
      return;
    }

    try {
      const result = (await handler(job.payload || {}, job)) ?? {};
      this.dbInstance
        .update(jobs)
        .set({
          status: "completed",
          resultJson: result,
          errorMessage: null,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(jobs.id, job.id))
        .run();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const canRetry = job.attempts < job.maxAttempts;
      const backoffMs = Math.min(300_000, Math.pow(2, job.attempts) * 5_000);
      const nextRunAfter = new Date(Date.now() + backoffMs).toISOString();

      this.dbInstance
        .update(jobs)
        .set({
          status: canRetry ? "queued" : "failed",
          runAfter: canRetry ? nextRunAfter : job.runAfter,
          errorMessage: message,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(jobs.id, job.id))
        .run();
    }
  }
}

export const jobQueue = new JobQueue();
