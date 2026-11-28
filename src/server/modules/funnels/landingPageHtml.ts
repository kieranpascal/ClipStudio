import { eq } from "drizzle-orm";
import { db } from "../../db/client";
import { affiliateOffers, experimentArms, landingPages } from "../../db/schema";
import { escapeHtml, normalizeSlug } from "../affiliates/urlSafety";

function safeJsonForScript(val: unknown): string {
  if (val === undefined) return "undefined";
  return JSON.stringify(val)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function renderLandingPageHtml(
  page: typeof landingPages.$inferSelect,
  query: Record<string, unknown>,
  selectedArm?: typeof experimentArms.$inferSelect | null,
  cspNonce?: string
): string {
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : "";
  const cleanSlug = normalizeSlug(page.slug);
  const linkedOffer = page.linkedOfferId
    ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, page.linkedOfferId)).get()
    : null;
  const disclosure =
    page.disclosureText ||
    "Affiliate Disclosure (#ad): We may earn a commission if you sign up through partner links on this page.";
  const clipId = typeof query.clip_id === "string" ? query.clip_id.trim() : "";
  const linkId = typeof query.link_id === "string" ? query.link_id.trim() : "";

  const armPayload = (selectedArm?.payloadJson || {}) as Record<string, unknown>;
  const headline =
    typeof armPayload.headline === "string" && armPayload.headline.trim()
      ? armPayload.headline.trim()
      : page.headline;
  const subheadline =
    typeof armPayload.subheadline === "string" && armPayload.subheadline.trim()
      ? armPayload.subheadline.trim()
      : page.subheadline;
  const leadMagnetTitle =
    typeof armPayload.leadMagnetTitle === "string" && armPayload.leadMagnetTitle.trim()
      ? armPayload.leadMagnetTitle.trim()
      : page.leadMagnetTitle;
  const ctaButtonText =
    typeof armPayload.ctaButtonText === "string" && armPayload.ctaButtonText.trim()
      ? armPayload.ctaButtonText.trim()
      : page.ctaButtonText;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(headline)} · ClipStudio</title>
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
  <main class="card" data-experiment-id="${escapeHtml(page.experimentId || "")}" data-arm-id="${escapeHtml(selectedArm?.id || "")}">
    <div class="badge">/lp/${escapeHtml(cleanSlug)} · ${escapeHtml(page.niche || "creator")}${selectedArm ? ` · ${escapeHtml(selectedArm.label)}` : ""}</div>
    <h1>${escapeHtml(headline)}</h1>
    ${subheadline ? `<p class="sub">${escapeHtml(subheadline)}</p>` : ""}
    <div class="magnet">
      <div class="magnet-k">Included Free Resource</div>
      <div><strong>${escapeHtml(leadMagnetTitle)}</strong></div>
    </div>

    <form id="optin-form">
      <input type="text" name="firstName" placeholder="First name (optional)" />
      <input type="email" name="email" required placeholder="you@example.com" />
      <button type="submit" id="submit-btn">${escapeHtml(ctaButtonText)}</button>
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

  <script${nonceAttr}>
    function isSafeClientHref(u) {
      return typeof u === 'string' && (u.indexOf('https://') === 0 || u.indexOf('http://') === 0 || u.indexOf('/') === 0);
    }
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
        slug: ${safeJsonForScript(cleanSlug)},
        email: String(fd.get('email') || '').trim(),
        firstName: String(fd.get('firstName') || '').trim() || undefined,
        sourceClipId: ${safeJsonForScript(clipId || undefined)},
        sourceLinkId: ${safeJsonForScript(linkId || undefined)},
        experimentId: ${safeJsonForScript(page.experimentId || undefined)},
        armId: ${safeJsonForScript(selectedArm?.id || undefined)},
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
        if (d.leadMagnetUrl && isSafeClientHref(d.leadMagnetUrl)) {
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
          slotEl.appendChild(h);
          slotEl.appendChild(p);
          if (isSafeClientHref(d.postOptInMonetization.targetUrl)) {
            const link = document.createElement('a');
            link.href = d.postOptInMonetization.targetUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = d.postOptInMonetization.ctaLabel || 'Continue';
            slotEl.appendChild(link);
          }
        }
        if (d.redirectUrl && isSafeClientHref(d.redirectUrl)) {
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
