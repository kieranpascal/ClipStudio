import type { UgcCreativePackRecord, UgcPackRecord } from "../../../shared/types";
import { escapeHtml } from "../affiliates/urlSafety";

export function renderUgcPackHtml(pack: UgcPackRecord): string {
  const hooksHtml = pack.hooks
    .map(
      (h) => `
      <div class="box">
        <div class="tag">${escapeHtml(h.label)} · ${escapeHtml(h.angle)}</div>
        <div class="txt">"${escapeHtml(h.scriptFirst3s)}"</div>
      </div>`
    )
    .join("");

  const bodiesHtml = pack.bodies
    .map(
      (b) => `
      <div class="box">
        <div class="tag" style="color:#10B981;">${escapeHtml(b.label)}</div>
        <div class="txt">${escapeHtml(b.scriptBody)}</div>
      </div>`
    )
    .join("");

  const ctasHtml = pack.ctas
    .map(
      (c) => `
      <div class="box">
        <div class="tag" style="color:#F59E0B;">${escapeHtml(c.label)}</div>
        <div class="txt">${escapeHtml(c.scriptCta)}</div>
      </div>`
    )
    .join("");

  const usageAdd = Math.round(pack.baseRateUsd * (pack.usageRightsPct / 100));
  const exclAdd = Math.round(pack.baseRateUsd * (pack.exclusivityPct / 100));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(pack.brandName)} UGC Creative Pack · ClipStudio</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin:0; background:#0B0E14; color:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; padding:24px 16px 48px; }
    .wrap { max-width:900px; margin:0 auto; background:#151922; border:1px solid #252C3B; border-radius:6px; padding:28px; }
    .badge { display:inline-block; font-family:monospace; font-size:11px; color:#10B981; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.08); padding:4px 9px; border-radius:3px; margin-bottom:10px; }
    h1 { margin:0 0 6px; font-size:26px; letter-spacing:-0.02em; }
    .sub { color:#94A3B8; font-size:14px; margin:0 0 22px; }
    .pricing { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px; margin-bottom:24px; }
    .p-card { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:12px 14px; }
    .p-k { font-family:monospace; font-size:10px; color:#94A3B8; text-transform:uppercase; }
    .p-v { font-family:monospace; font-size:20px; font-weight:700; margin-top:4px; color:#F8FAFC; }
    h2 { font-family:monospace; font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#94A3B8; margin:20px 0 10px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px; }
    .box { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:14px; }
    .tag { font-family:monospace; font-size:11px; color:#E1392B; font-weight:700; margin-bottom:6px; }
    .txt { font-size:13px; line-height:1.55; color:#E2E8F0; }
    .disc { margin-top:24px; padding-top:14px; border-top:1px solid #252C3B; font-size:11px; color:#94A3B8; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="badge">/ugc/${escapeHtml(pack.token)} · MODULAR 3×2×2 CREATIVE PACK · EXPIRES ${escapeHtml(pack.usageRightsExpiresAt.slice(0, 10))}</div>
    <h1>${escapeHtml(pack.brandName)} — ${escapeHtml(pack.productName)}</h1>
    <p class="sub">12 modular paid-ad combinations (3 Hooks × 2 Proof Bodies × 2 Direct-Response CTAs) · Niche: ${escapeHtml(pack.niche || "creator")}</p>

    <section class="pricing">
      <div class="p-card"><div class="p-k">Base Creative Pack</div><div class="p-v">$${pack.baseRateUsd.toFixed(0)}</div></div>
      <div class="p-card"><div class="p-k">Paid Ad Usage (+${pack.usageRightsPct}%)</div><div class="p-v">+$${usageAdd}</div></div>
      <div class="p-card"><div class="p-k">Category Exclusivity (+${pack.exclusivityPct}%)</div><div class="p-v">+$${exclAdd}</div></div>
      <div class="p-card" style="border-color:rgba(16,185,129,0.45);"><div class="p-k" style="color:#10B981;">Full Buyout Total</div><div class="p-v" style="color:#10B981;">$${pack.buyoutUsd.toFixed(0)}</div></div>
    </section>

    <h2>1. Three Visual &amp; Spoken Hooks (0–3s)</h2>
    <div class="grid">${hooksHtml}</div>

    <h2>2. Two Proof &amp; Demo Bodies (3–25s)</h2>
    <div class="grid">${bodiesHtml}</div>

    <h2>3. Two Direct-Response CTAs (25–35s)</h2>
    <div class="grid">${ctasHtml}</div>

    <footer class="disc">
      <strong>Usage Rights &amp; Compliance Notice:</strong> Paid media whitelisting &amp; Spark Ads usage expires on ${escapeHtml(pack.usageRightsExpiresAt.slice(0, 10))}. All creator placements include UK ASA / US FTC #ad disclosure.
    </footer>
  </main>
</body>
</html>`;
}

export function renderUgcCreativePackHtml(pack: UgcCreativePackRecord): string {
  const slotGrid = (items: UgcCreativePackRecord["hooks"], color: string) =>
    items
      .map(
        (item) => `<div class="box">
          <div class="tag" style="color:${color};">${escapeHtml(item.label)}${item.angle ? ` · ${escapeHtml(item.angle)}` : ""}</div>
          <div class="txt">${escapeHtml(item.text)}</div>
        </div>`
      )
      .join("");

  const expiryText = pack.usageRightsDays === 0 ? "PERPETUAL" : `${pack.daysUntilExpiry}d left (${pack.expiresAt.slice(0, 10)})`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(pack.brandName)} · 3×2×2 UGC Creative Pack</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin:0; background:#0B0E14; color:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; padding:24px 16px 48px; }
    .wrap { max-width:920px; margin:0 auto; background:#151922; border:1px solid #252C3B; border-radius:6px; padding:28px; }
    .badge { display:inline-block; font-family:monospace; font-size:11px; color:#10B981; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.08); padding:4px 9px; border-radius:3px; margin-bottom:10px; }
    h1 { margin:0 0 6px; font-size:25px; }
    .sub { color:#94A3B8; font-size:13px; margin:0 0 20px; }
    .pricing { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px; margin-bottom:22px; }
    .p-card { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:12px 14px; }
    .p-k { font-family:monospace; font-size:10px; color:#94A3B8; text-transform:uppercase; }
    .p-v { font-family:monospace; font-size:19px; font-weight:700; margin-top:4px; color:#F8FAFC; }
    h2 { font-family:monospace; font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#94A3B8; margin:20px 0 10px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px; }
    .box { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:14px; }
    .tag { font-family:monospace; font-size:11px; font-weight:700; margin-bottom:6px; }
    .txt { font-size:13px; line-height:1.5; color:#E2E8F0; }
    .disc { margin-top:24px; padding-top:14px; border-top:1px solid #252C3B; font-size:11px; color:#94A3B8; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="badge">/ugc/${escapeHtml(pack.reviewToken)} · ${pack.permutationsCount} PERMUTATIONS · STATUS: ${escapeHtml(pack.clientStatus.toUpperCase())}</div>
    <h1>${escapeHtml(pack.brandName)} — ${escapeHtml(pack.targetPlatform)} 3×2×2 UGC Pack</h1>
    <p class="sub">${pack.hooks.length} Hooks × ${pack.bodies.length} Proof Bodies × ${pack.ctas.length} CTAs = ${pack.permutationsCount} modular ad combinations</p>
    <section class="pricing">
      <div class="p-card"><div class="p-k">Usage Rights</div><div class="p-v">${escapeHtml(expiryText)}</div></div>
      <div class="p-card"><div class="p-k">Whitelisting Fee</div><div class="p-v">$${pack.whitelistingFeeUsd.toFixed(0)}</div></div>
      <div class="p-card" style="border-color:rgba(16,185,129,0.45);"><div class="p-k" style="color:#10B981;">Buyout Total</div><div class="p-v" style="color:#10B981;">$${pack.buyoutTotalUsd.toFixed(0)}</div></div>
    </section>
    <h2>1. Hooks (${pack.hooks.length})</h2>
    <div class="grid">${slotGrid(pack.hooks, "#E1392B")}</div>
    <h2>2. Proof Bodies (${pack.bodies.length})</h2>
    <div class="grid">${slotGrid(pack.bodies, "#10B981")}</div>
    <h2>3. Direct-Response CTAs (${pack.ctas.length})</h2>
    <div class="grid">${slotGrid(pack.ctas, "#F59E0B")}</div>
    <footer class="disc">All creative variants include compliant UK ASA / US FTC disclosure framing.</footer>
  </main>
</body>
</html>`;
}
