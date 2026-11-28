import { type VisualDiagramKey, renderVisualDiagramSvg } from "../../../shared/registry";
import type { LivingPitchDeckResponse } from "../../../shared/types";
import { escapeHtml } from "../affiliates/urlSafety";

export function renderPublicPitchDeckHtml(deck: LivingPitchDeckResponse, cspNonce?: string): string {
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : "";
  const slidesHtml = deck.slides
    .map((slide, idx) => {
      const svgMarkup = renderVisualDiagramSvg(
        (slide.visualKey as VisualDiagramKey) || "pitch_academy"
      );
      const metricsHtml = slide.metrics
        .map(
          (m) => `<div class="metric">
            <div class="m-top"><span>${escapeHtml(m.label)}</span><span class="m-badge">${escapeHtml(m.badge)}</span></div>
            <div class="m-val">${escapeHtml(m.value)}</div>
          </div>`
        )
        .join("");

      const bulletsHtml = slide.bullets
        .map((b) => `<li>${escapeHtml(b)}</li>`)
        .join("");

      return `<section class="slide ${idx === 0 ? "active" : ""}" data-slide-index="${idx}">
        <div class="slide-head">
          <span class="cat">${escapeHtml(slide.category.toUpperCase())} · SLIDE ${String(slide.slideNumber).padStart(2, "0")}/${String(deck.slides.length).padStart(2, "0")}</span>
          <span class="live-pill">LIVE REGISTRY SYNC</span>
        </div>
        <h1>${escapeHtml(slide.title)}</h1>
        <p class="sub">${escapeHtml(slide.subtitle)}</p>
        <div class="grid">
          <div class="col">
            <p class="body">${escapeHtml(slide.bodyMarkdown)}</p>
            <ul>${bulletsHtml}</ul>
            <div class="metrics">${metricsHtml}</div>
          </div>
          <div class="visual-box">${svgMarkup}</div>
        </div>
      </section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(deck.title)}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin:0; background:#0B0E14; color:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; padding:20px; }
    .topbar { max-width:1120px; margin:0 auto 14px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:10px 14px; background:#151922; border:1px solid #252C3B; border-radius:6px; font-family:monospace; font-size:12px; }
    .brand { font-weight:800; color:#F8FAFC; }
    .brand span { color:#E1392B; }
    .controls { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    button { background:#0E1117; color:#F8FAFC; border:1px solid #252C3B; padding:6px 12px; border-radius:4px; cursor:pointer; font-family:monospace; font-size:11px; font-weight:700; }
    button.primary { background:#E1392B; border-color:#E1392B; }
    .deck { max-width:1120px; margin:0 auto; }
    .slide { display:none; background:#151922; border:1px solid #252C3B; border-radius:6px; padding:28px; }
    .slide.active { display:block; }
    body.show-all .slide { display:block; margin-bottom:20px; page-break-after:always; }
    .slide-head { display:flex; justify-content:space-between; align-items:center; font-family:monospace; font-size:11px; margin-bottom:10px; }
    .cat { color:#E1392B; font-weight:700; }
    .live-pill { color:#10B981; border:1px solid rgba(16,185,129,0.4); padding:2px 8px; border-radius:3px; }
    h1 { margin:0 0 6px; font-size:26px; letter-spacing:-0.02em; }
    .sub { margin:0 0 18px; color:#94A3B8; font-size:14px; }
    .grid { display:grid; grid-template-columns:1.15fr 1fr; gap:20px; align-items:start; }
    @media (max-width:860px) { .grid { grid-template-columns:1fr; } }
    .body { margin:0 0 12px; color:#CBD5E1; font-size:14px; line-height:1.55; }
    ul { margin:0 0 16px; padding-left:18px; color:#E2E8F0; font-size:13px; line-height:1.55; }
    li { margin-bottom:5px; }
    .metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:8px; }
    .metric { background:#0E1117; border:1px solid #252C3B; border-radius:4px; padding:10px; }
    .m-top { display:flex; justify-content:space-between; gap:4px; font-family:monospace; font-size:9px; color:#94A3B8; }
    .m-badge { color:#10B981; }
    .m-val { font-family:monospace; font-size:17px; font-weight:800; margin-top:4px; }
    .visual-box { background:#0B0E14; border:1px solid #252C3B; border-radius:6px; padding:10px; }
    .visual-box svg { width:100%; height:auto; display:block; }
    @media print {
      body { background:#0B0E14; padding:0; }
      .topbar { display:none; }
      .slide { display:block !important; page-break-after:always; margin-bottom:16px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">CLIP<span>STUDIO</span> V2 · LIVING PITCH DECK (${deck.liveFeaturesCount} LIVE · ${deck.plannedFeaturesCount} PLANNED · ${deck.liveToolsCount} TOOLS)</div>
    <div class="controls">
      <button type="button" id="prevBtn">← Prev</button>
      <span id="counter">1 / ${deck.slides.length}</span>
      <button type="button" id="nextBtn" class="primary">Next →</button>
      <button type="button" id="allBtn">Show All / Print</button>
    </div>
  </header>
  <main class="deck" id="deck">${slidesHtml}</main>
  <script${nonceAttr}>
    (function(){
      var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
      var idx = 0;
      var counter = document.getElementById('counter');
      function show(next) {
        idx = (next + slides.length) % slides.length;
        slides.forEach(function(el, i){ el.classList.toggle('active', i === idx); });
        counter.textContent = (idx + 1) + ' / ' + slides.length;
      }
      document.getElementById('prevBtn').addEventListener('click', function(){ show(idx - 1); });
      document.getElementById('nextBtn').addEventListener('click', function(){ show(idx + 1); });
      document.getElementById('allBtn').addEventListener('click', function(){
        document.body.classList.toggle('show-all');
      });
      document.addEventListener('keydown', function(e){
        if (e.key === 'ArrowRight') show(idx + 1);
        if (e.key === 'ArrowLeft') show(idx - 1);
      });
    })();
  </script>
</body>
</html>`;
}
