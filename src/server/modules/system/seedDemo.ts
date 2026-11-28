import { count } from "drizzle-orm";
import type { SeedDemoResponse } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clippingBounties,
  clips,
  cloakedLinks,
  emailSequences,
  emailSteps,
  experimentArms,
  experiments,
  landingPages,
  playbookRules,
  trainingFeedback,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { buildSeedDatasets } from "./seedDemoData";

export function runIdempotentDemoSeed(userId?: string): SeedDemoResponse {
  const existingClips = Number(db.select({ total: count() }).from(clips).get()?.total || 0);
  if (existingClips > 0) {
    return {
      seeded: false,
      skippedReason: `Workspace already contains ${existingClips} clip(s); demo seed skipped to protect Live Data.`,
      inserted: {
        clips: 0,
        affiliateOffers: 0,
        landingPages: 0,
        experiments: 0,
        playbookRules: 0,
        swipeEntries: 0,
      },
    };
  }

  const now = new Date().toISOString();
  const data = buildSeedDatasets(now);

  const clipRes = db.insert(clips).values(data.clips).onConflictDoNothing().run();
  const offerRes = db.insert(affiliateOffers).values(data.offers).onConflictDoNothing().run();
  db.insert(emailSequences).values(data.emailSequences).onConflictDoNothing().run();
  const lpRes = db.insert(landingPages).values(data.landingPages).onConflictDoNothing().run();
  db.insert(cloakedLinks).values(data.cloakedLinks).onConflictDoNothing().run();
  db.insert(clippingBounties).values(data.clippingBounties).onConflictDoNothing().run();
  db.insert(emailSteps).values(data.emailSteps).onConflictDoNothing().run();
  const expRes = db.insert(experiments).values(data.experiments).onConflictDoNothing().run();
  db.insert(experimentArms).values(data.arms).onConflictDoNothing().run();
  const ruleRes = db.insert(playbookRules).values(data.playbookRules).onConflictDoNothing().run();
  const swpRes = db.insert(trainingFeedback).values(data.feedback).onConflictDoNothing().run();

  writeAuditLog({
    actor: "user",
    action: "demo_data_seeded",
    entityType: "system",
    entityId: "seed-demo",
    status: "executed",
    details: {
      clips: clipRes.changes,
      offers: offerRes.changes,
      landingPages: lpRes.changes,
      experiments: expRes.changes,
      playbookRules: ruleRes.changes,
      userId: userId ?? null,
    },
  });

  return {
    seeded: true,
    inserted: {
      clips: clipRes.changes,
      affiliateOffers: offerRes.changes,
      landingPages: lpRes.changes,
      experiments: expRes.changes,
      playbookRules: ruleRes.changes,
      swipeEntries: swpRes.changes,
    },
  };
}
