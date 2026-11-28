import type { MediaKitLivePayload } from "../../../shared/types";
import { escapeHtml } from "../affiliates/urlSafety";

export function renderMediaKitHtml(payload: MediaKitLivePayload, cspNonce?: string): string {
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : "";
  const { config, metrics, rateCard, activeSponsors } = payload;
  const niches =
    config.featuredNiches.length > 0 ? config.featuredNiches : [config.niche || "tech-ai"];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(config.creatorName)} · Live Media Kit & Rate Card</title>
  <style>
    * { box-sizing:border-box; }
    body { margin:0; background:#0B0E14; color:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; padding:28px 18px; }
    .wrap { max-width:940px; margin:0 auto; }
    .panel { background:#151922; border:1px solid #252C3B; border-radius:6px; padding:24px; margin-bottom:18px; }
    .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
    .grid4 { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; }
    .kpi { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:14px; }
    .kpi-k { font-size:11px; color:#94A3B8; text-transform:uppercase; }
    .kpi-v { font-size:22px; font-weight:700; margin-top:4px; color:#10B981; }
    .tag { display:inline-block; font-size:11px; padding:3px 8px; border-radius:3px; border:1px solid #252C3B; background:#0E1117; color:#CBD5E1; margin-right:6px; }
    .sliders { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:14px; margin-top:14px; }
    input[type=range] { width:100%; accent-color:#E1392B; }
    .cta { display:inline-block; padding:10px 18px; background:#E1392B; color:#FFF; font-weight:700; text-decoration:none; border-radius:4px; font-size:13px; }
  </style>
</head>
<body>
  <div class="wrap">
    <section class="panel">
      <div class="mono" style="font-size:11px;color:#E1392B;letter-spacing:0.08em;text-transform:uppercase;">
        LIVE AUTO-GENERATED CREATOR MEDIA KIT · ${escapeHtml(config.handle)}
      </div>
      <h1 style="margin:8px 0 6px;font-size:28px;">${escapeHtml(config.creatorName)}</h1>
      <p style="margin:0 0 14px;color:#94A3B8;font-size:15px;">${escapeHtml(config.tagline)}</p>
      <div>${niches.map((n) => `<span class="tag mono">${escapeHtml(n)}</span>`).join("")}</div>
    </section>

    <section class="panel">
      <div class="mono" style="font-size:11px;color:#94A3B8;margin-bottom:10px;">VERIFIED SQLITE FLEET TELEMETRY</div>
      <div class="grid4">
        <div class="kpi"><div class="kpi-k mono">Clip Reach</div><div class="kpi-v mono">${metrics.totalClipViews.toLocaleString()}</div></div>
        <div class="kpi"><div class="kpi-k mono">Published Clips</div><div class="kpi-v mono" style="color:#F8FAFC;">${metrics.publishedClips} / ${metrics.totalClips}</div></div>
        <div class="kpi"><div class="kpi-k mono">Tracked /go Clicks</div><div class="kpi-v mono">${metrics.totalLinkClicks.toLocaleString()}</div></div>
        <div class="kpi"><div class="kpi-k mono">Owned Subscribers</div><div class="kpi-v mono" style="color:#F59E0B;">${metrics.totalSubscribers.toLocaleString()}</div></div>
      </div>
    </section>

    <section class="panel">
      <div class="mono" style="font-size:11px;color:#E1392B;margin-bottom:6px;">INTERACTIVE SPONSORSHIP RATE CARD</div>
      <div class="grid4">
        <div class="kpi"><div class="kpi-k mono">Single Integration</div><div class="kpi-v mono" id="rc-single" style="color:#F8FAFC;">$${rateCard.singlePostUsd.toLocaleString()}</div></div>
        <div class="kpi"><div class="kpi-k mono">+ Usage Rights</div><div class="kpi-v mono" id="rc-usage">$${rateCard.withUsageRightsUsd.toLocaleString()}</div></div>
        <div class="kpi"><div class="kpi-k mono">+ Exclusivity</div><div class="kpi-v mono" id="rc-excl" style="color:#F59E0B;">$${rateCard.withExclusivityUsd.toLocaleString()}</div></div>
        <div class="kpi"><div class="kpi-k mono">${config.bundlePostsCount}-Post Bundle (${config.bundleDiscountPct}% Off)</div><div class="kpi-v mono" id="rc-bundle">$${rateCard.bundleTotalUsd.toLocaleString()}</div></div>
      </div>
      <div class="sliders">
        <label class="mono" style="font-size:12px;color:#CBD5E1;">
          Paid Usage Rights (+<span id="lbl-usage">${config.usageRightsPct}</span>%)
          <input id="sl-usage" type="range" min="0" max="75" step="5" value="${config.usageRightsPct}" />
        </label>
        <label class="mono" style="font-size:12px;color:#CBD5E1;">
          Category Exclusivity (+<span id="lbl-excl">${config.exclusivityPct}</span>%)
          <input id="sl-excl" type="range" min="0" max="200" step="10" value="${config.exclusivityPct}" />
        </label>
      </div>
      <div style="margin-top:16px;">
        <a class="cta" href="mailto:${escapeHtml(config.contactEmail)}?subject=Sponsorship%20Inquiry%20(${encodeURIComponent(config.handle)})">
          Book Integration · ${escapeHtml(config.contactEmail)}
        </a>
      </div>
    </section>

    ${
      activeSponsors.length > 0
        ? `<section class="panel">
            <div class="mono" style="font-size:11px;color:#94A3B8;margin-bottom:10px;">RECENT BRAND PARTNERSHIPS</div>
            <div class="grid4">
              ${activeSponsors
                .map(
                  (s) =>
                    `<div class="kpi"><div class="kpi-k mono">${escapeHtml(s.dealModel || "sponsor")} · ${escapeHtml(s.status)}</div><div style="font-weight:700;margin-top:4px;">${escapeHtml(s.brand)}</div></div>`
                )
                .join("")}
            </div>
          </section>`
        : ""
    }
  </div>
  <script${nonceAttr}>
    const base = ${Number(config.basePostRateUsd)};
    const bundleCount = ${Math.max(2, Number(config.bundlePostsCount || 5))};
    const bundleDiscount = ${Number(config.bundleDiscountPct || 15)};
    const slUsage = document.getElementById('sl-usage');
    const slExcl = document.getElementById('sl-excl');
    function recalc() {
      const u = Number(slUsage.value);
      const e = Number(slExcl.value);
      document.getElementById('lbl-usage').textContent = u;
      document.getElementById('lbl-excl').textContent = e;
      document.getElementById('rc-usage').textContent = '$' + Math.round(base * (1 + u / 100)).toLocaleString();
      document.getElementById('rc-excl').textContent = '$' + Math.round(base * (1 + e / 100)).toLocaleString();
      const bTotal = Math.round(base * bundleCount * (1 - bundleDiscount / 100) * (1 + u / 200));
      document.getElementById('rc-bundle').textContent = '$' + bTotal.toLocaleString();
    }
    slUsage.addEventListener('input', recalc);
    slExcl.addEventListener('input', recalc);
  </script>
</body>
</html>`;
}
