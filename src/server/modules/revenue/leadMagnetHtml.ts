import type { LeadMagnetRecord } from "../../../shared/types";
import { escapeHtml, isSafeHttpUrl, normalizeSlug } from "../affiliates/urlSafety";

function resolveSafeCtaHref(raw: string | null | undefined): string {
  if (!raw) return "#";
  const trimmed = raw.trim();
  if (trimmed.startsWith("/go/") || trimmed.startsWith("/lp/")) return trimmed;
  return isSafeHttpUrl(trimmed) ? trimmed : "#";
}

export function renderLeadMagnetMarkdown(magnet: LeadMagnetRecord): string {
  const lines: string[] = [
    `# ${magnet.title}`,
    `Format: ${magnet.format.replace(/_/g, " ").toUpperCase()} | Niche: ${magnet.niche || "creator"}`,
    "",
    magnet.summary,
    "",
  ];
  for (const sec of magnet.sections) {
    lines.push(`## ${sec.heading}`);
    for (const b of sec.bullets) {
      lines.push(`- ${b}`);
    }
    lines.push("");
  }
  lines.push(`---`);
  lines.push(`**Next Step:** ${magnet.ctaHeadline}${magnet.ctaUrl ? ` (${magnet.ctaUrl})` : ""}`);
  lines.push("");
  lines.push(`*Disclosure:* ${magnet.disclosureText}`);
  return lines.join("\n");
}

export function renderLeadMagnetHtml(
  magnet: LeadMagnetRecord,
  activeVariant?: {
    variantKey: "A" | "B";
    headline: string;
    ctaHeadline: string;
    platform?: string;
    cspNonce?: string;
  }
): string {
  const nonceAttr = activeVariant?.cspNonce ? ` nonce="${escapeHtml(activeVariant.cspNonce)}"` : "";
  const cleanSlug = normalizeSlug(magnet.slug);
  const safeHref = resolveSafeCtaHref(magnet.ctaUrl);
  const formatBadge = magnet.format.replace(/_/g, " ").toUpperCase();
  const variantKey = activeVariant?.variantKey ?? "A";
  const displayTitle = activeVariant?.headline || magnet.title;
  const displayCtaHeadline = activeVariant?.ctaHeadline || magnet.ctaHeadline;
  const platformParam = activeVariant?.platform || "web";
  const trackedCtaHref =
    safeHref !== "#"
      ? `/lm/${escapeHtml(cleanSlug)}/cta?variant=${escapeHtml(variantKey)}&platform=${encodeURIComponent(platformParam)}`
      : "#";

  const sectionsHtml = magnet.sections
    .map(
      (sec, idx) => `
      <section class="sec">
        <div class="sec-k">STEP ${String(idx + 1).padStart(2, "0")}</div>
        <h2>${escapeHtml(sec.heading)}</h2>
        <ul>
          ${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}
        </ul>
      </section>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(magnet.title)} · ClipStudio</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin:0; background:#0B0E14; color:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; padding:24px 16px 48px; }
    .wrap { max-width:720px; margin:0 auto; background:#151922; border:1px solid #252C3B; border-radius:6px; padding:28px; }
    .top { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px; }
    .badge { font-family:monospace; font-size:11px; letter-spacing:0.06em; color:#10B981; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.08); padding:4px 9px; border-radius:3px; }
    .actions { display:flex; gap:8px; }
    .btn-ghost { font-family:monospace; font-size:11px; color:#CBD5E1; background:#0E1117; border:1px solid #252C3B; padding:6px 10px; border-radius:4px; text-decoration:none; cursor:pointer; }
    .btn-ghost:hover { border-color:#E1392B; color:#FFF; }
    h1 { margin:0 0 10px; font-size:26px; line-height:1.2; letter-spacing:-0.02em; }
    .summary { margin:0 0 22px; color:#94A3B8; font-size:14px; line-height:1.55; }
    .sec { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:16px 18px; margin-bottom:14px; }
    .sec-k { font-family:monospace; font-size:10px; color:#E1392B; letter-spacing:0.08em; margin-bottom:4px; }
    .sec h2 { margin:0 0 10px; font-size:16px; }
    .sec ul { margin:0; padding-left:18px; color:#E2E8F0; font-size:14px; line-height:1.6; }
    .sec li { margin-bottom:6px; }
    .cta { margin-top:20px; padding:18px; border-radius:4px; border:1px solid rgba(16,185,129,0.4); background:rgba(16,185,129,0.08); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .cta-btn { display:inline-block; padding:10px 16px; background:#E1392B; color:#FFF; font-weight:700; font-size:13px; border-radius:4px; text-decoration:none; }
    .disc { margin-top:20px; padding-top:14px; border-top:1px solid #252C3B; font-size:11px; line-height:1.5; color:#94A3B8; }
    @media print {
      body { background:#FFF; color:#0B1120; padding:0; }
      .wrap { background:#FFF; border:none; padding:0; }
      .sec { background:#F8FAFC; border-color:#CBD5E1; color:#0B1120; }
      .sec ul { color:#1E293B; }
      .actions { display:none; }
    }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="top">
      <div class="badge">/lm/${escapeHtml(cleanSlug)} · ${escapeHtml(formatBadge)} · ${escapeHtml(magnet.niche || "creator")} · VAR ${escapeHtml(variantKey)}</div>
      <div class="actions">
        <button type="button" class="btn-ghost" id="print-btn">Print / Save PDF</button>
        <a class="btn-ghost" href="/lm/${escapeHtml(cleanSlug)}?format=md">Download .MD</a>
      </div>
    </div>
    <h1>${escapeHtml(displayTitle)}</h1>
    <p class="summary">${escapeHtml(magnet.summary)}</p>
    ${sectionsHtml}
    ${
      trackedCtaHref !== "#"
        ? `<div class="cta">
            <div>
              <div style="font-family:monospace;font-size:10px;color:#10B981;text-transform:uppercase;">Recommended Next Step</div>
              <div style="font-weight:700;font-size:15px;margin-top:2px;">${escapeHtml(displayCtaHeadline)}</div>
            </div>
            <a class="cta-btn" href="${escapeHtml(trackedCtaHref)}" target="_blank" rel="noopener noreferrer">Open Recommended Resource →</a>
          </div>`
        : ""
    }
    <footer class="disc">
      <strong>FTC / UK ASA Affiliate Disclosure (#ad):</strong> ${escapeHtml(magnet.disclosureText)}
    </footer>
  </main>
  <script${nonceAttr}>
    document.getElementById('print-btn')?.addEventListener('click', function () { window.print(); });
  </script>
</body>
</html>`;
}
