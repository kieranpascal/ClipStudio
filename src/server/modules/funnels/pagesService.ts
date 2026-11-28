import crypto from "node:crypto";
import { desc, eq, or } from "drizzle-orm";
import type { LandingPageRecord, PostOptInMonetizationSlot } from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, attributionEvents, landingPages } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { assertSafeHttpUrl, escapeHtml, normalizeSlug } from "../affiliates/urlSafety";

function mapLandingPageRow(
  row: typeof landingPages.$inferSelect,
  stats?: { views: number; optins: number }
): LandingPageRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    niche: row.niche,
    headline: row.headline,
    subheadline: row.subheadline,
    leadMagnetTitle: row.leadMagnetTitle,
    leadMagnetUrl: row.leadMagnetUrl,
    ctaButtonText: row.ctaButtonText,
    linkedOfferId: row.linkedOfferId,
    linkedSequenceId: row.linkedSequenceId,
    postOptinSlot: (row.postOptinSlotJson ?? null) as PostOptInMonetizationSlot | null,
    experimentId: row.experimentId,
    disclosureText: row.disclosureText,
    viewsCount: stats?.views ?? 0,
    optinsCount: stats?.optins ?? 0,
    active: row.active,
    createdAt: row.createdAt,
  };
}

export function listLandingPages(): LandingPageRecord[] {
  const rows = db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).all();
  const events = db.select().from(attributionEvents).all().filter((e) => !e.isSimulated);
  const stats = new Map<string, { views: number; optins: number }>();

  for (const ev of events) {
    if (!ev.lpId) continue;
    const entry = stats.get(ev.lpId) || { views: 0, optins: 0 };
    if (ev.eventType === "lp_view") entry.views += 1;
    else if (ev.eventType === "email_optin") entry.optins += 1;
    stats.set(ev.lpId, entry);
  }

  return rows.map((r) => mapLandingPageRow(r, stats.get(r.id)));
}

export function findLandingPageBySlug(rawSlug: string): typeof landingPages.$inferSelect | null {
  const clean = normalizeSlug(rawSlug);
  if (!clean) return null;
  const row = db
    .select()
    .from(landingPages)
    .where(or(eq(landingPages.slug, clean), eq(landingPages.slug, `/${clean}`)))
    .get();
  return row ?? null;
}

export function createLandingPage(
  input: {
    slug: string;
    niche?: string;
    headline: string;
    subheadline?: string | null;
    leadMagnetTitle: string;
    leadMagnetUrl?: string | null;
    ctaButtonText?: string;
    linkedOfferId?: string | null;
    linkedSequenceId?: string | null;
    postOptinSlot?: PostOptInMonetizationSlot | null;
    experimentId?: string | null;
    disclosureText?: string | null;
    active?: boolean;
  },
  actorUserId?: string
): LandingPageRecord {
  const cleanSlug = normalizeSlug(input.slug);
  if (!cleanSlug) throw new Error("INVALID_SLUG");
  if (findLandingPageBySlug(cleanSlug)) throw new Error("SLUG_EXISTS");

  const leadMagnetUrl = input.leadMagnetUrl
    ? assertSafeHttpUrl(input.leadMagnetUrl, "Lead Magnet URL")
    : null;

  if (input.postOptinSlot?.enabled && input.postOptinSlot.targetUrl) {
    assertSafeHttpUrl(input.postOptinSlot.targetUrl, "Post-Opt-In Slot URL");
  }

  const now = new Date().toISOString();
  const id = `lp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(landingPages)
    .values({
      id,
      slug: cleanSlug,
      niche: input.niche ?? "tech-ai",
      headline: input.headline,
      subheadline: input.subheadline ?? null,
      leadMagnetTitle: input.leadMagnetTitle,
      leadMagnetUrl,
      ctaButtonText: input.ctaButtonText || "Send Me The Kit",
      linkedOfferId: input.linkedOfferId ?? null,
      linkedSequenceId: input.linkedSequenceId ?? null,
      postOptinSlotJson: (input.postOptinSlot ?? null) as Record<string, unknown> | null,
      experimentId: input.experimentId ?? null,
      disclosureText:
        input.disclosureText ??
        "Affiliate Disclosure (#ad): We may earn a commission from partner links on this page.",
      active: input.active ?? true,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "landing_page_created",
    entityType: "landing_page",
    entityId: id,
    status: "executed",
    details: { slug: cleanSlug, active: input.active ?? true, userId: actorUserId ?? null },
  });

  return mapLandingPageRow(db.select().from(landingPages).where(eq(landingPages.id, id)).get()!);
}

export function updateLandingPage(
  id: string,
  patch: Partial<{
    slug: string;
    niche: string;
    headline: string;
    subheadline: string | null;
    leadMagnetTitle: string;
    leadMagnetUrl: string | null;
    ctaButtonText: string;
    linkedOfferId: string | null;
    linkedSequenceId: string | null;
    postOptinSlot: PostOptInMonetizationSlot | null;
    experimentId: string | null;
    disclosureText: string | null;
    active: boolean;
  }>,
  actorUserId?: string
): LandingPageRecord | null {
  const existing = db.select().from(landingPages).where(eq(landingPages.id, id)).get();
  if (!existing) return null;

  const nextSlug = patch.slug ? normalizeSlug(patch.slug) : normalizeSlug(existing.slug);
  const leadMagnetUrl =
    patch.leadMagnetUrl !== undefined
      ? patch.leadMagnetUrl
        ? assertSafeHttpUrl(patch.leadMagnetUrl, "Lead Magnet URL")
        : null
      : existing.leadMagnetUrl;

  if (patch.postOptinSlot?.enabled && patch.postOptinSlot.targetUrl) {
    assertSafeHttpUrl(patch.postOptinSlot.targetUrl, "Post-Opt-In Slot URL");
  }

  db.update(landingPages)
    .set({
      slug: nextSlug,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      headline: patch.headline ?? existing.headline,
      subheadline: patch.subheadline !== undefined ? patch.subheadline : existing.subheadline,
      leadMagnetTitle: patch.leadMagnetTitle ?? existing.leadMagnetTitle,
      leadMagnetUrl,
      ctaButtonText: patch.ctaButtonText ?? existing.ctaButtonText,
      linkedOfferId:
        patch.linkedOfferId !== undefined ? patch.linkedOfferId : existing.linkedOfferId,
      linkedSequenceId:
        patch.linkedSequenceId !== undefined
          ? patch.linkedSequenceId
          : existing.linkedSequenceId,
      postOptinSlotJson:
        patch.postOptinSlot !== undefined
          ? (patch.postOptinSlot as Record<string, unknown> | null)
          : existing.postOptinSlotJson,
      experimentId:
        patch.experimentId !== undefined ? patch.experimentId : existing.experimentId,
      disclosureText:
        patch.disclosureText !== undefined ? patch.disclosureText : existing.disclosureText,
      active: patch.active ?? existing.active,
    })
    .where(eq(landingPages.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "landing_page_updated",
    entityType: "landing_page",
    entityId: id,
    status: "executed",
    details: { slug: nextSlug, userId: actorUserId ?? null },
  });

  return mapLandingPageRow(db.select().from(landingPages).where(eq(landingPages.id, id)).get()!);
}

export function deleteLandingPage(id: string, actorUserId?: string): boolean {
  const res = db.delete(landingPages).where(eq(landingPages.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "landing_page_deleted",
      entityType: "landing_page",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}

export function recordLandingPageView(
  page: typeof landingPages.$inferSelect,
  query: Record<string, unknown>
): string {
  const now = new Date().toISOString();
  const eventId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  const clipId =
    typeof query.clip_id === "string" && query.clip_id.trim() ? query.clip_id.trim() : null;
  const linkId =
    typeof query.link_id === "string" && query.link_id.trim() ? query.link_id.trim() : null;
  const platform =
    typeof query.platform === "string" && query.platform.trim() ? query.platform.trim() : "web";

  db.insert(attributionEvents)
    .values({
      id: eventId,
      eventType: "lp_view",
      clipId,
      offerId: page.linkedOfferId,
      linkId,
      lpId: page.id,
      experimentId: page.experimentId,
      armId: null,
      subscriberId: null,
      platform,
      subIdRaw: normalizeSlug(page.slug),
      amountUsd: 0,
      isRecurring: false,
      isSimulated: false,
      metadataJson: { slug: normalizeSlug(page.slug) },
      occurredAt: now,
    })
    .run();

  return eventId;
}

export function renderLandingPageHtml(
  page: typeof landingPages.$inferSelect,
  query: Record<string, unknown>
): string {
  const cleanSlug = normalizeSlug(page.slug);
  const linkedOffer = page.linkedOfferId
    ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, page.linkedOfferId)).get()
    : null;
  const disclosure =
    page.disclosureText ||
    "Affiliate Disclosure (#ad): We may earn a commission if you sign up through partner links on this page.";
  const clipId = typeof query.clip_id === "string" ? query.clip_id.trim() : "";
  const linkId = typeof query.link_id === "string" ? query.link_id.trim() : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(page.headline)} · ClipStudio</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; background:#0B0E14; color:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; display:flex; align-items:center; justify-content:center; padding:20px; }
    .card { width:100%; max-width:440px; background:#151922; border:1px solid #252C3B; border-radius:6px; padding:26px; box-shadow:0 24px 60px rgba(0,0,0,0.55); }
    .badge { display:inline-block; font-family:monospace; font-size:11px; letter-spacing:0.06em; text-transform:uppercase; color:#10B981; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.08); padding:3px 8px; border-radius:3px; margin-bottom:12px; }
    h1 { margin:0 0 10px; font-size:24px; line-height:1.2; letter-spacing:-0.02em; }
    .sub { margin:0 0 18px; font-size:14px; line-height:1.5; color:#94A3B8; }
    .magnet { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:12px 14px; margin-bottom:16px; font-size:13px; }
    .magnet-k { font-family:monospace; font-size:10px; text-transform:uppercase; color:#F59E0B; margin-bottom:4px; }
    input { width:100%; height:42px; padding:0 12px; margin-bottom:10px; border-radius:4px; border:1px solid #252C3B; background:#0B0E14; color:#F8FAFC; font-size:14px; }
    input:focus { outline:none; border-color:#E1392B; }
    button { width:100%; height:44px; border:none; border-radius:4px; background:#E1392B; color:#FFF; font-size:14px; font-weight:700; cursor:pointer; }
    button:hover { background:#C83024; }
    .disc { margin-top:14px; padding-top:12px; border-top:1px solid #252C3B; font-size:11px; line-height:1.45; color:#94A3B8; }
    .hidden { display:none; }
    .upsell { margin-top:14px; padding:14px; border-radius:4px; border:1px solid rgba(16,185,129,0.4); background:rgba(16,185,129,0.07); }
    .upsell a { display:inline-block; margin-top:8px; padding:9px 14px; background:#10B981; color:#0B0E14; font-weight:700; font-size:13px; text-decoration:none; border-radius:4px; }
    .err { margin-top:8px; color:#F87171; font-size:12px; }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">/lp/${escapeHtml(cleanSlug)} · ${escapeHtml(page.niche || "creator")}</div>
    <h1>${escapeHtml(page.headline)}</h1>
    ${page.subheadline ? `<p class="sub">${escapeHtml(page.subheadline)}</p>` : ""}
    <div class="magnet">
      <div class="magnet-k">Included Free Resource</div>
      <div><strong>${escapeHtml(page.leadMagnetTitle)}</strong></div>
    </div>

    <form id="optin-form">
      <input type="text" name="firstName" placeholder="First name (optional)" />
      <input type="email" name="email" required placeholder="you@example.com" />
      <button type="submit" id="submit-btn">${escapeHtml(page.ctaButtonText)}</button>
      <div id="form-err" class="err hidden"></div>
    </form>

    <section id="post-optin" class="hidden">
      <div class="magnet">
        <div class="magnet-k" style="color:#10B981;">Confirmed · Check Your Inbox</div>
        <div id="confirm-copy">You're in! Your kit is queued now.</div>
        <div id="magnet-link-wrap" style="margin-top:8px;"></div>
      </div>
      <div id="monetization-slot" class="upsell hidden"></div>
      <div id="redirect-wrap" style="margin-top:14px;font-size:13px;color:#CBD5E1;"></div>
    </section>

    <div class="disc">
      <strong>FTC / UK ASA Disclosure:</strong> ${escapeHtml(disclosure)}
      ${linkedOffer ? `<div style="margin-top:4px;font-family:monospace;font-size:10px;color:#64748B;">Partner: ${escapeHtml(linkedOffer.partnerName)}</div>` : ""}
    </div>
  </main>

  <script>
    const form = document.getElementById('optin-form');
    const errEl = document.getElementById('form-err');
    const postEl = document.getElementById('post-optin');
    const slotEl = document.getElementById('monetization-slot');
    const redirEl = document.getElementById('redirect-wrap');
    const magnetWrap = document.getElementById('magnet-link-wrap');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.classList.add('hidden');
      const fd = new FormData(form);
      const payload = {
        slug: ${JSON.stringify(cleanSlug)},
        email: String(fd.get('email') || '').trim(),
        firstName: String(fd.get('firstName') || '').trim() || undefined,
        sourceClipId: ${JSON.stringify(clipId || undefined)},
        sourceLinkId: ${JSON.stringify(linkId || undefined)},
      };
      try {
        const res = await fetch('/api/public/optin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error((json && json.error && json.error.message) || 'Opt-in failed');
        }
        const d = json.data;
        form.classList.add('hidden');
        postEl.classList.remove('hidden');
        if (d.leadMagnetUrl) {
          const a = document.createElement('a');
          a.href = d.leadMagnetUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.style.color = '#10B981';
          a.textContent = 'Download Lead Magnet →';
          magnetWrap.appendChild(a);
        }
        if (d.postOptInMonetization && d.postOptInMonetization.enabled) {
          slotEl.classList.remove('hidden');
          const h = document.createElement('div');
          h.style.fontWeight = '700';
          h.textContent = '[' + d.postOptInMonetization.provider.toUpperCase() + '] ' + d.postOptInMonetization.headline;
          const p = document.createElement('div');
          p.style.fontSize = '12px';
          p.style.color = '#CBD5E1';
          p.style.marginTop = '4px';
          p.textContent = d.postOptInMonetization.description || '';
          const link = document.createElement('a');
          link.href = d.postOptInMonetization.targetUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = d.postOptInMonetization.ctaLabel || 'Continue';
          slotEl.appendChild(h);
          slotEl.appendChild(p);
          slotEl.appendChild(link);
        }
        if (d.redirectUrl) {
          const rLink = document.createElement('a');
          rLink.href = d.redirectUrl;
          rLink.target = '_blank';
          rLink.rel = 'noopener noreferrer';
          rLink.style.color = '#E1392B';
          rLink.style.fontWeight = '700';
          rLink.textContent = 'Continue to Featured Partner Offer →';
          redirEl.appendChild(rLink);
        }
      } catch (err) {
        errEl.textContent = err.message || 'Unable to submit.';
        errEl.classList.remove('hidden');
      }
    });
  </script>
</body>
</html>`;
}
