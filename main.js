const d3 = window.d3;
const data = await fetch("data.json").then(r => r.json());

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dur = ms => (reduced ? 0 : ms);
const fmt = d3.format(",");

const C = {
  snow: "#e9eef8", frost: "#a9c6e8", gold: "#f2c45c", red: "#d8434b", pine: "#5fae86",
  dim: "rgba(255,255,255,0.14)", ink: "#f3ecdc", ink2: "#d2c8b4",
};
const KIND_COLOR = { cinema: "#e0474f", tv: "#e8b33f", video: "#6fa8ec" };
const KIND_NAME = { cinema: "Cinema and streaming", tv: "TV movie", video: "Home video" };

const THEME_NAME = {
  family: "Family", work_business: "Work", santa: "Santa", romance: "Romance", travel: "Travel",
  christmas_eve: "Christmas Eve", magic: "Magic", homecoming: "Going home", snow_winter: "Snow",
  small_town: "Small town", redemption: "Redemption",
};
const THEME_COLOR = {
  family: "#d8434b", work_business: "#f2c45c", santa: "#e46a5a", romance: "#e98fae", travel: "#a9c6e8",
  christmas_eve: "#f5dfa6", magic: "#b9a2e6", homecoming: "#e8915a", snow_winter: "#dfe9f7",
  small_town: "#7cc49d", redemption: "#d9b47a",
};
const THEMES = Object.keys(THEME_NAME);

const band = r => (r >= 7.5 ? "Beloved" : r >= 6.5 ? "Well liked" : r >= 5.5 ? "Mixed feelings" : "Lukewarm");
const votesText = v => (v >= 1e6 ? `about ${(v / 1e6).toFixed(1)} million ratings` : `about ${fmt(v)} ratings`);

/* ---------------- tooltip ---------------- */
const tip = document.getElementById("tooltip");
function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.classList.add("show");
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = x + 16, top = y + 16;
  if (left + w > innerWidth - 8) left = x - w - 16;
  if (top + h > innerHeight - 8) top = y - h - 16;
  tip.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
}
const hideTip = () => tip.classList.remove("show");
addEventListener("scroll", hideTip, { passive: true });

function filmTip(f) {
  const meta = [f.y, f.d, f.c].filter(Boolean).join(" · ");
  return `<b>${f.t}</b><span class="tt-meta">${meta}</span><br><span class="tt-band">${band(f.r)}</span> <span class="tt-meta">${votesText(f.v)}</span>`;
}

/* Nearest-point hover for dense SVG dot charts; works for mouse and touch. */
function hoverLayer(svg, points, html, radius = 24, onHover) {
  const delaunay = d3.Delaunay.from(points, p => p.px, p => p.py);
  svg.on("pointermove pointerdown", ev => {
    const [mx, my] = d3.pointer(ev);
    const i = delaunay.find(mx, my);
    const p = points[i];
    if (p && Math.hypot(p.px - mx, p.py - my) < radius) {
      showTip(html(p), ev.clientX, ev.clientY);
      onHover?.(p);
    } else { hideTip(); onHover?.(null); }
  }).on("pointerleave", () => { hideTip(); onHover?.(null); });
}

function size(el) {
  const r = el.getBoundingClientRect();
  return [Math.max(280, r.width), Math.max(260, r.height)];
}

/* ---------------- falling snow ---------------- */
(function snowfall() {
  if (reduced) return;
  const cv = document.getElementById("snow"), ctx = cv.getContext("2d");
  let W, H, flakes = [];
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(150, (W * H) / 11000));
    flakes = d3.range(n).map(() => ({
      x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() ** 2 * 2.4,
      s: 0.25 + Math.random() * 0.7, p: Math.random() * 6.28, o: 0.35 + Math.random() * 0.5,
    }));
  }
  resize(); addEventListener("resize", resize);
  let t = 0;
  (function frame() {
    if (!document.hidden) {
      t += 0.01;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.s * (0.6 + f.r * 0.35);
        f.x += Math.sin(t + f.p) * 0.35;
        if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
        ctx.globalAlpha = f.o;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fillStyle = "#f3f6ff"; ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  })();
})();

/* ---------------- hero string of lights ---------------- */
const decadeCounts = d3.rollups(data.snow, v => v.length, d => Math.floor(d[0] / 10) * 10).sort((a, b) => a[0] - b[0]);
function drawHeroLights() {
  const svg = d3.select("#hero-lights"); svg.selectAll("*").remove();
  const W = innerWidth, sag = Math.min(90, W * 0.08), n = decadeCounts.length;
  const xs = d3.range(n).map(i => (W * (i + 0.5)) / n);
  const yAt = x => 20 + sag * (1 - ((2 * x) / W - 1) ** 2);
  svg.append("path").attr("d", d3.line().curve(d3.curveNatural)(d3.range(0, W + 1, W / 40).map(x => [x, yAt(x)])))
    .attr("stroke", "#2c3550").attr("stroke-width", 2).attr("fill", "none");
  const r = d3.scaleSqrt().domain([0, d3.max(decadeCounts, d => d[1])]).range([3, Math.min(17, W / n / 2.6)]);
  const palette = [C.red, C.gold, C.pine, C.frost];
  const g = svg.selectAll("g.b").data(decadeCounts).join("g")
    .attr("transform", (d, i) => `translate(${xs[i]},${yAt(xs[i])})`)
    .style("cursor", "default");
  g.each(function (d, i) {
    const s = d3.select(this), col = palette[i % 4], rr = r(d[1]);
    s.append("circle").attr("class", "bulb-glow twinkle").attr("cy", 6 + rr).attr("r", rr * 2.6).attr("fill", col).attr("opacity", 0.35)
      .style("filter", "blur(8px)").style("--delay", `${-i * 0.37}s`).style("--dur", `${2.6 + (i % 3) * 0.7}s`);
    s.append("rect").attr("x", -3.5).attr("y", -2).attr("width", 7).attr("height", 7).attr("rx", 1.5).attr("fill", "#3b4562");
    s.append("ellipse").attr("cy", 5 + rr).attr("rx", rr * 0.82).attr("ry", rr * 1.05).attr("fill", col);
    s.append("ellipse").attr("cx", -rr * 0.3).attr("cy", 5 + rr * 0.6).attr("rx", rr * 0.22).attr("ry", rr * 0.35).attr("fill", "#fff").attr("opacity", 0.55);
    s.append("circle").attr("cy", 5 + rr).attr("r", Math.max(rr * 1.4, 18)).attr("fill", "transparent");
  });
  g.on("pointermove pointerdown", (ev, d) => showTip(`<b>The ${d[0]}s</b><span class="tt-meta">${fmt(d[1])} Christmas films</span>`, ev.clientX, ev.clientY))
    .on("pointerleave", hideTip);
  // marquee bulbs on the little cinema
  const mb = d3.select(".marquee-bulbs"); mb.selectAll("*").remove();
  d3.range(14).forEach(i => mb.append("circle").attr("class", "twinkle").attr("cx", 22 + i * 9.6).attr("cy", 36).attr("r", 2).style("--delay", `${-i * 0.2}s`).style("--dur", "1.6s"));
  d3.range(14).forEach(i => mb.append("circle").attr("class", "twinkle").attr("cx", 22 + i * 9.6).attr("cy", 78).attr("r", 2).style("--delay", `${-i * 0.2 - 0.8}s`).style("--dur", "1.6s"));
}

/* ---------------- prologue read-along ---------------- */
(function readAlong() {
  const el = document.querySelector(".read-along");
  const text = el.textContent.trim();
  el.setAttribute("aria-label", text);
  el.innerHTML = text.split(/\s+/).map(w => `<span class="w" aria-hidden="true">${w}</span> `).join("");
  if (reduced) return;
  const words = [...el.querySelectorAll(".w")];
  const update = () => {
    const r = el.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
    const k = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle("on", i < k));
  };
  addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
  update();
})();

/* ---------------- scrollytelling engine ---------------- */
function scrolly(sectionId, chart) {
  const steps = [...document.querySelectorAll(`#${sectionId} .step`)];
  let current = 0;
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const i = +e.target.dataset.step;
      steps.forEach(s => s.classList.toggle("active", s === e.target));
      if (i !== current) { current = i; chart.step(i); }
    }
  }, { rootMargin: "-48% 0px -48% 0px" });
  steps.forEach(s => io.observe(s));
  steps[0].classList.add("active");
  return { get current() { return current; } };
}

/* ================= CHAPTER I: snow drifts ================= */
const snowChart = (() => {
  const svg = d3.select("#snow-chart"), note = document.getElementById("snow-note");
  const films = data.snow.map(([y, t, c], i) => ({ y, t, c, i }));
  const byTitle = (t, y) => films.find(f => f.t === t && f.y === y);
  const famous = [
    byTitle("It's a Wonderful Life", 1946) || films.find(f => f.t.startsWith("It's a Wonderful") || f.t.startsWith("It’s a Wonderful")),
    films.find(f => f.t.startsWith("Miracle on 34th Street") && f.y === 1947),
    films.find(f => f.t === "White Christmas" && f.y === 1954),
  ].filter(Boolean);
  let step = 0, layout;

  function build() {
    svg.selectAll("*").remove();
    const [W, H] = size(svg.node());
    const m = { t: 40, r: 10, b: 34, l: 10 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    // choose bin width and dot spacing so the tallest drift fits
    let best = null;
    for (const bin of [1, 2, 5]) {
      const bins = d3.rollup(films, v => v.length, f => Math.floor(f.y / bin) * bin);
      const nb = Math.ceil((2027 - 1895) / bin), binPx = iw / nb, mx = d3.max(bins.values());
      for (let s = 8; s >= 2.6; s -= 0.2) {
        const cols = Math.max(1, Math.floor(binPx / s)), rows = Math.ceil(mx / cols);
        if (rows * s <= ih) { if (!best || s > best.s + 0.4) best = { bin, s, cols, binPx }; break; }
      }
    }
    const { bin, s, cols, binPx } = best;
    const x = d3.scaleLinear().domain([1895, 2027]).range([m.l, m.l + iw]);
    const base = m.t + ih;
    const counters = new Map();
    for (const f of films) {
      const b = Math.floor(f.y / bin) * bin, k = counters.get(b) || 0; counters.set(b, k + 1);
      const col = k % cols, row = Math.floor(k / cols);
      f.px = x(b) + (col + 0.5) * (binPx / cols);
      f.py = base - (row + 0.5) * s;
      f.sx = m.l + Math.random() * iw; f.sy = m.t + Math.random() * ih * 0.9;
    }
    const r = Math.max(1.1, s * 0.36);
    layout = { x, base, W, H, m, r, s };

    svg.append("path").attr("d", `M0 ${base + 2} Q ${W * 0.3} ${base - 4} ${W * 0.55} ${base + 1} T ${W} ${base}`).attr("stroke", "rgba(233,238,248,0.35)").attr("fill", "none");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${base + 6})`)
      .call(d3.axisBottom(x).tickValues(W < 600 ? [1900, 1940, 1980, 2020] : d3.range(1900, 2030, 20)).tickFormat(d3.format("d")).tickSize(0))
      .call(g => g.select(".domain").remove());
    svg.append("g").attr("class", "flakes").selectAll("circle").data(films).join("circle").attr("r", r).attr("fill", C.snow);
    svg.append("g").attr("class", "annot");
    hoverLayer(svg, films, f => `<b>${f.t}</b><span class="tt-meta">${f.y}${f.c ? " · " + f.c : ""}</span>`, Math.max(14, s * 2));
    render(true);
  }

  function annotate(fn) {
    const a = svg.select(".annot");
    a.selectAll("*").remove();
    if (fn) a.attr("opacity", 0).transition().delay(dur(500)).duration(dur(400)).attr("opacity", 1), fn(a), a.selectAll("text").raise();
  }
  function hand(a, x, y, text, anchor = "start", cls = "hand") {
    return a.append("text").attr("class", cls).attr("x", x).attr("y", y).attr("text-anchor", anchor).text(text);
  }
  function arrow(a, x1, y1, x2, y2) {
    const mx = (x1 + x2) / 2 + (y2 - y1) * 0.2, my = (y1 + y2) / 2 - (x2 - x1) * 0.2;
    a.append("path").attr("class", "annot-line").attr("d", `M${x1},${y1} Q${mx},${my} ${x2},${y2}`);
    a.append("circle").attr("cx", x2).attr("cy", y2).attr("r", 2.5).attr("fill", C.ink2);
  }

  function render(instant) {
    const { x, base, W, r, m } = layout;
    const flakes = svg.select(".flakes").selectAll("circle");
    const t = flakes.transition().duration(instant ? 0 : dur(1100)).ease(d3.easeCubicInOut)
      .delay(f => (instant || reduced ? 0 : step === 1 ? (f.px / W) * 500 + Math.random() * 300 : 0));
    const settled = step > 0;
    t.attr("cx", f => (settled ? f.px : f.sx)).attr("cy", f => (settled ? f.py : f.sy))
      .attr("r", f => (step === 2 && famous.includes(f) ? r * 2.2 : r))
      .attr("fill", f => {
        if (step === 2) return f.y >= 1940 && f.y < 1960 ? (famous.includes(f) ? C.gold : "#f6e3b0") : "rgba(233,238,248,0.28)";
        if (step === 3) return f.y < 1990 ? C.frost : f.y >= 2010 && f.y < 2020 ? C.gold : "rgba(233,238,248,0.28)";
        if (step === 4) return f.y >= 2020 ? C.gold : "rgba(233,238,248,0.4)";
        return C.snow;
      })
      .attr("opacity", f => (step === 0 ? 0.35 + (f.i % 7) / 10 : 1));

    const small = W < 600;
    note.textContent = "";
    if (step === 0) annotate(null);
    if (step === 1) annotate(a => {
      const first = films[0];
      hand(a, first.px + 26, first.py - 70, "1898: the first one");
      arrow(a, first.px + 30, first.py - 62, first.px + 2, first.py - 8);
      const peak = d3.max(films, f => base - f.py);
      hand(a, x(2012), base - peak - 14, small ? "2012" : "2012: 69 films in one year", "middle");
    });
    if (step === 2) annotate(a => {
      famous.forEach((f, i) => {
        const tx = small ? x(1905) : f.px + 40 + i * 30, ty = m.t + 30 + i * 30;
        hand(a, tx, ty, `${f.t} (${f.y})`, "start", "hand gold");
        if (small) arrow(a, tx + 40, ty + 6, f.px, f.py - r * 2);
        else arrow(a, tx - 6, ty - 6, f.px, f.py - r * 2);
      });
    });
    if (step === 3) {
      const pre = films.filter(f => f.y < 1990).length, ten = films.filter(f => f.y >= 2010 && f.y < 2020).length;
      annotate(a => {
        const topPre = d3.min(films.filter(f => f.y < 1990), f => f.py);
        hand(a, x(1950), topPre - 30, `before 1990: ${fmt(pre)}`, "middle").attr("fill", C.frost);
        const topTen = d3.min(films.filter(f => f.y >= 2010 && f.y < 2020), f => f.py);
        hand(a, x(2014), topTen - 16, `the 2010s: ${fmt(ten)}`, small ? "end" : "middle", "hand gold");
      });
    }
    if (step === 4) annotate(a => {
      const top = d3.min(films.filter(f => f.y >= 2020), f => f.py);
      hand(a, x(2022), top - 60, "still landing", "end", "hand gold");
      arrow(a, x(2016), top - 52, x(2022), top - 8);
    });
  }

  build();
  return { step(i) { step = i; render(false); }, build };
})();
scrolly("ch1", snowChart);

/* ================= Interlude: made for TV strands ================= */
(function tvStrands() {
  const kinds = ["cinema", "tv", "video"];
  d3.select("#tv-legend").html(kinds.map(k => `<span><i style="color:${KIND_COLOR[k]};background:${KIND_COLOR[k]}"></i>${KIND_NAME[k]}</span>`).join(""));
  const wrap = d3.select("#tv-strands");
  const rows = data.decadeTypes.map(d => {
    const total = kinds.reduce((s, k) => s + (d[k] || 0), 0);
    // largest remainder so each strand has exactly 20 bulbs
    const raw = kinds.map(k => ((d[k] || 0) / total) * 20), fl = raw.map(Math.floor);
    let left = 20 - d3.sum(fl);
    raw.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    const bulbs = kinds.flatMap((k, i) => d3.range(fl[i]).map(() => k));
    return { ...d, total, bulbs };
  });
  const row = wrap.selectAll(".strand").data(rows).join("div").attr("class", "strand");
  row.append("span").attr("class", "strand-dec").text(d => `${d.dec}s`);
  row.append("svg").attr("viewBox", "0 0 400 34").attr("preserveAspectRatio", "none").each(function (d) {
    const s = d3.select(this);
    s.append("path").attr("d", d3.range(4).map(i => `M${i * 100},6 Q${i * 100 + 50},16 ${i * 100 + 100},6`).join(" ")).attr("stroke", "#2c3550").attr("stroke-width", 1.5).attr("fill", "none").attr("vector-effect", "non-scaling-stroke");
    s.selectAll("ellipse").data(d.bulbs).join("ellipse")
      .attr("cx", (k, i) => 10 + i * 20).attr("cy", (k, i) => { const x = 10 + i * 20, u = (x % 100) / 100; return 6 + 10 * 4 * u * (1 - u) * 0.5 + 9; })
      .attr("rx", 4.2).attr("ry", 7).attr("fill", k => KIND_COLOR[k]).attr("class", "bulb").attr("opacity", reduced ? 1 : 0.1);
  });
  row.append("span").attr("class", "strand-n").text(d => fmt(d.total));
  row.on("pointermove pointerdown", (ev, d) => showTip(`<b>The ${d.dec}s</b><span class="tt-meta">${kinds.map(k => `${KIND_NAME[k]}: ${d[k] || 0}`).join("<br>")}</span>`, ev.clientX, ev.clientY))
    .on("pointerleave", hideTip);
  if (reduced) return;
  new IntersectionObserver((es, io) => {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    row.each(function (d, ri) {
      d3.select(this).selectAll(".bulb").transition().delay((k, i) => ri * 90 + i * 25).duration(250).attr("opacity", 1);
    });
  }, { threshold: 0.3 }).observe(wrap.node());
})();

/* ================= CHAPTER II: ornament tree ================= */
const treeChart = (() => {
  const svg = d3.select("#tree-chart");
  const eras = { all: data.themes.overall, ...Object.fromEntries(Object.entries(data.themes.eras).map(([k, v]) => [k, v])) };
  const eraKeys = ["all", "before 1990", "1990–2009", "2010 on"];
  const eraLabel = { all: "All years", "before 1990": "Before 1990", "1990–2009": "1990–2009", "2010 on": "2010 on" };
  const rowsDef = [["small_town", "redemption"], ["magic", "homecoming", "snow_winter"], ["romance", "travel", "christmas_eve"], ["work_business", "family", "santa"]];
  let era = "all", step = 0, L;

  const toggle = d3.select("#era-toggle").selectAll("button").data(eraKeys).join("button")
    .attr("class", "chip plain").text(k => eraLabel[k]).on("click", (ev, k) => { era = k; render(); });

  function build() {
    svg.selectAll("*").remove();
    const [W, H] = size(svg.node());
    const cx = W / 2, top = H * 0.06, bot = H * 0.94, tw = Math.min(W * 0.96, H * 0.95);
    const hw = y => ((y - top) / (bot - top)) * tw / 2;
    // tiers of the tree
    const tiers = 4, g = svg.append("g");
    for (let i = 0; i < tiers; i++) {
      const y0 = top + (i / tiers) * (bot - top) * 0.92, y1 = top + ((i + 1) / tiers) * (bot - top);
      const w1 = hw(y1) * 1.02;
      g.append("path").attr("d", `M${cx},${y0} L${cx + w1},${y1} Q${cx},${y1 + 16} ${cx - w1},${y1} Z`).attr("fill", i % 2 ? "#163a2c" : "#1a4232");
      g.append("path").attr("d", `M${cx - w1},${y1} Q${cx - w1 / 2},${y1 + 10} ${cx},${y1 + 8} T ${cx + w1},${y1}`).attr("stroke", "rgba(233,238,248,0.55)").attr("stroke-width", 3).attr("fill", "none").attr("stroke-linecap", "round");
    }
    g.append("rect").attr("x", cx - tw * 0.04).attr("y", bot + 4).attr("width", tw * 0.08).attr("height", H * 0.05).attr("fill", "#3a2418");
    // star
    const star = d3.symbol().type(d3.symbolStar).size(Math.max(400, tw * 2.2));
    svg.append("path").attr("d", star()).attr("transform", `translate(${cx},${top})`).attr("fill", C.gold).attr("class", "twinkle").style("filter", "drop-shadow(0 0 12px #f2c45c)");

    // ornament slots: garland rows
    const slots = {};
    const rowYs = [0.3, 0.5, 0.7, 0.9].map(f => top + f * (bot - top));
    rowsDef.forEach((row, ri) => {
      const y = rowYs[ri], w = hw(y) * (row.length === 2 ? 1 : 0.78);
      const pts = row.map((t, i) => [cx - w + (2 * w * (i + 0.5)) / row.length, y + Math.sin(i + ri) * 6]);
      g.append("path").attr("d", d3.line().curve(d3.curveNatural)([[cx - w * 1.15, y - 18], ...pts.map(p => [p[0], p[1] - 14]), [cx + w * 1.15, y - 18]]))
        .attr("stroke", "#f2c45c").attr("stroke-opacity", 0.55).attr("stroke-width", 1.4).attr("fill", "none").attr("stroke-dasharray", "1 5").attr("stroke-linecap", "round");
      row.forEach((t, i) => (slots[t] = { x: pts[i][0], y: pts[i][1], spacing: (2 * w) / row.length }));
    });
    const maxShare = d3.max(Object.values(eras), e => d3.max(THEMES, t => e[t]));
    const rMax = Math.min(d3.min(Object.values(slots), s => s.spacing) * 0.42, (rowYs[1] - rowYs[0]) * 0.36);
    const rs = d3.scaleSqrt().domain([0, maxShare]).range([0, rMax]);
    L = { slots, rs, cx, W, H };

    const orn = svg.append("g").selectAll("g.orn").data(THEMES).join("g").attr("class", "orn").attr("transform", t => `translate(${slots[t].x},${slots[t].y})`);
    orn.append("line").attr("class", "string").attr("y1", -14).attr("stroke", "rgba(242,196,92,0.6)");
    orn.append("circle").attr("class", "ghost").attr("fill", "none").attr("stroke", C.ink2).attr("stroke-dasharray", "2 3").attr("opacity", 0);
    orn.append("circle").attr("class", "halo").attr("fill", t => THEME_COLOR[t]).attr("opacity", 0.22).style("filter", "blur(6px)");
    orn.append("circle").attr("class", "ball").attr("fill", t => THEME_COLOR[t]);
    orn.append("ellipse").attr("class", "shine").attr("fill", "#fff").attr("opacity", 0.45);
    orn.append("rect").attr("class", "cap").attr("width", 8).attr("height", 5).attr("x", -4).attr("rx", 1).attr("fill", "#c9b07a");
    orn.append("text").attr("class", "label").attr("text-anchor", "middle").style("font-size", W < 500 ? "13px" : "15px");
    orn.append("text").attr("class", "label-num").attr("text-anchor", "middle");
    orn.selectAll("text").attr("paint-order", "stroke").attr("stroke", "#163a2c").attr("stroke-width", 4).attr("stroke-linejoin", "round");
    orn.on("pointermove pointerdown", (ev, t) => {
      const lines = eraKeys.map(k => `${eraLabel[k]}: ${Math.round(eras[k][t] * 100)}%`).join("<br>");
      showTip(`<b>${THEME_NAME[t]}</b><span class="tt-meta">${lines}</span>`, ev.clientX, ev.clientY);
    }).on("pointerleave", hideTip);
    render(true);
  }

  function render(instant) {
    const { rs } = L, vals = eras[era], before = eras["before 1990"];
    toggle.attr("aria-pressed", k => String(k === era));
    const recipe = new Set(["work_business", "travel", "homecoming", "small_town", "family", "romance"]);
    const focus = step === 1 ? new Set(["family", "santa"]) : step === 4 ? recipe : null;
    const T = sel => sel.transition().duration(instant ? 0 : dur(700)).ease(d3.easeBackOut.overshoot(1.4));
    const orn = svg.selectAll("g.orn");
    const r = t => Math.max(3, rs(vals[t]));
    const lift = t => (L.W < 500 && rowsDef.slice(0, -1).some(row => row.indexOf(t) === 1) ? 26 : 0);
    T(orn).attr("opacity", t => (focus && !focus.has(t) ? 0.28 : 1));
    T(orn.select(".ball")).attr("r", r);
    T(orn.select(".halo")).attr("r", t => r(t) * 1.4);
    T(orn.select(".shine")).attr("cx", t => -r(t) * 0.35).attr("cy", t => -r(t) * 0.35).attr("rx", t => r(t) * 0.22).attr("ry", t => r(t) * 0.3);
    T(orn.select(".cap")).attr("y", t => -r(t) - 4);
    T(orn.select(".string")).attr("y2", t => -r(t) - 3);
    T(orn.select(".label")).attr("y", t => r(t) + 18 + lift(t)).text(t => THEME_NAME[t]);
    T(orn.select(".label-num")).attr("y", t => r(t) + 33 + lift(t)).text(t => `${Math.round(vals[t] * 100)}%`);
    const showGhost = era === "2010 on";
    T(orn.select(".ghost")).attr("r", t => Math.max(3, rs(before[t]))).attr("opacity", showGhost ? 0.8 : 0);
  }

  build();
  return {
    step(i) { step = i; era = i === 2 ? "before 1990" : i >= 3 ? "2010 on" : "all"; render(false); },
    build,
  };
})();
scrolly("ch2", treeChart);

/* ================= Interlude: marquee title words ================= */
(function marquees() {
  const eras = Object.entries(data.titleWords);
  const firstEra = new Set(eras[0][1].top.slice(0, 14).map(d => d[0]));
  const wrap = d3.select("#marquees");
  const maxShare = d3.max(eras, ([, e]) => d3.max(e.top, d => d[1] / e.n));
  const card = wrap.selectAll(".marquee").data(eras).join("div").attr("class", "marquee");
  card.append("p").attr("class", "marquee-head").text(([k]) => k[0].toUpperCase() + k.slice(1));
  const board = card.append("div").attr("class", "marquee-board");
  board.each(function ([k, e], ei) {
    const rows = d3.select(this).selectAll(".word-row").data(e.top.slice(0, 7)).join("div").attr("class", "word-row");
    rows.append("span").attr("class", d => `word${ei > 0 && !firstEra.has(d[0]) ? " new" : ""}`).text(d => d[0]);
    rows.append("span").attr("class", "word-n").text(d => `1 in ${Math.round(e.n / d[1])}`);
    rows.append("span").attr("class", "word-bar").style("transform", d => `scaleX(${d[1] / e.n / maxShare})`);
  });
})();

/* ================= CHAPTER III: classics ================= */
const classicChart = (() => {
  const svg = d3.select("#classic-chart");
  const films = data.films.filter(f => f.y >= 1930).map((f, i) => ({ ...f, i }));
  const find = (t, y) => films.find(f => f.t === t && f.y === y);
  const giant = find("Die Hard", 1988);
  const classics = [find("It's a Wonderful Life", 1946), find("Home Alone", 1990), find("A Christmas Story", 1983),
    find("The Nightmare Before Christmas", 1993), find("Klaus", 2019)].filter(Boolean);
  let step = 0, L;

  d3.select("#classic-legend").html(`<span>Each light is one film</span><span><i style="color:${C.gold};background:${C.gold}"></i>Higher means better rated</span>`);

  function build() {
    svg.selectAll("*").remove();
    const [W, H] = size(svg.node());
    const m = { t: 30, r: 16, b: 34, l: 36 };
    const x = d3.scaleLinear().domain([1930, 2025]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([1, 9.2]).range([H - m.b, m.t]);
    const rv = d3.scaleSqrt().domain([1000, d3.max(films, f => f.v)]).range([1.6, Math.min(26, W / 32)]);
    // deterministic jitter inside each half-point row
    films.forEach(f => {
      const h = Math.sin(f.i * 12.9898) * 43758.5453; const j = h - Math.floor(h);
      f.px = x(f.y + (j - 0.5) * 0.8); f.py = y(f.r + (((f.i * 7919) % 100) / 100 - 0.5) * 0.36);
    });
    L = { x, y, rv, W, H, m };
    svg.append("g").attr("class", "grid").selectAll("line").data([2, 3, 4, 5, 6, 7, 8]).join("line")
      .attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l - 8},0)`)
      .call(d3.axisLeft(y).tickValues([2, 3, 4, 5, 6, 7, 8, 9]).tickSize(0)).call(g => g.select(".domain").remove());
    svg.append("text").attr("class", "label-num").attr("x", m.l - 8).attr("y", m.t - 14).attr("text-anchor", "end").text("/10");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b + 10})`)
      .call(d3.axisBottom(x).tickValues(W < 600 ? [1940, 1980, 2020] : d3.range(1930, 2030, 10)).tickFormat(d3.format("d")).tickSize(0))
      .call(g => g.select(".domain").remove());
    svg.append("path").attr("class", "garland").attr("fill", "none").attr("stroke", C.gold).attr("stroke-width", 2.5).attr("stroke-linecap", "round");
    svg.append("g").attr("class", "garland-bulbs");
    const lights = svg.append("g").selectAll("g.light").data(films).join("g").attr("class", "light").attr("transform", f => `translate(${f.px},${f.py})`);
    lights.append("circle").attr("class", "glow").attr("fill", C.gold).style("filter", "blur(5px)");
    lights.append("circle").attr("class", "core");
    svg.append("g").attr("class", "annot");
    hoverLayer(svg, films, filmTip, 22);
    render(true);
  }

  function render(instant) {
    const { x, y, rv, W, m } = L;
    const T = sel => sel.transition().duration(instant ? 0 : dur(800)).ease(d3.easeCubicInOut);
    const sized = step >= 2;
    const hi = step === 2 ? new Set([giant]) : step === 3 ? new Set(classics) : null;
    const lights = svg.selectAll("g.light");
    const r = f => (sized ? rv(f.v) : 2.4);
    T(lights.select(".core")).attr("r", r)
      .attr("fill", f => (hi ? (hi.has(f) ? C.gold : "rgba(246,227,176,0.35)") : "#f6e3b0"));
    T(lights.select(".glow")).attr("r", f => r(f) * 2.2)
      .attr("opacity", f => (hi ? (hi.has(f) ? 0.55 : 0.04) : sized ? 0.18 : 0.1));

    // garland of decade medians
    const meds = data.decadeRatings.filter(d => d.dec >= 1930).map(d => [x(d.dec + 5), y(d.median), d]);
    const garland = svg.select(".garland").attr("d", d3.line().curve(d3.curveCatmullRom)(meds.map(p => [p[0], p[1]])));
    const len = garland.node().getTotalLength();
    const showG = step >= 1;
    garland.attr("stroke-dasharray", `${len} ${len}`).transition().duration(instant ? 0 : dur(1200))
      .attr("stroke-dashoffset", showG ? 0 : len).attr("opacity", step >= 2 ? 0.35 : 1);
    const gb = svg.select(".garland-bulbs").selectAll("circle").data(showG ? meds : []).join("circle")
      .attr("cx", p => p[0]).attr("cy", p => p[1]).attr("r", 4.5).attr("fill", C.red).attr("stroke", C.gold).attr("stroke-width", 1.5);
    gb.attr("opacity", step >= 2 ? 0.35 : 1);

    const a = svg.select(".annot"); a.selectAll("*").remove();
    const hand = (px, py, text, anchor = "start", cls = "hand") => a.append("text").attr("class", cls).attr("x", px).attr("y", py).attr("text-anchor", anchor).text(text);
    const line = (x1, y1, x2, y2) => a.append("path").attr("class", "annot-line").attr("d", `M${x1},${y1} Q${(x1 + x2) / 2},${Math.min(y1, y2) - 20} ${x2},${y2}`);
    if (step === 1) {
      const old = meds.find(p => p[2].dec === 1960), modern = meds.find(p => p[2].dec === 2000);
      if (old) hand(old[0], old[1] - 22, `${old[2].median.toFixed(1)} in the ${old[2].dec}s`, "middle", "hand gold");
      if (modern) hand(modern[0], modern[1] + 40, `${modern[2].median.toFixed(1)} in the ${modern[2].dec}s`, "middle", "hand gold");
    }
    if (step === 2 && giant) {
      const tx = W < 600 ? m.l + 10 : Math.max(m.l + 10, giant.px - 200), ty = y(4);
      hand(tx, ty, "Die Hard (1988)", "start", "hand gold");
      hand(tx, ty + 24, "the most-rated Christmas film", "start");
      line(tx + 60, ty - 22, giant.px, giant.py + rv(giant.v) + 4);
    }
    if (step === 3) {
      const placed = [];
      const hits = b => placed.some(p => b.x < p.x + p.width + 6 && p.x < b.x + b.width + 6 && b.y < p.y + p.height && p.y < b.y + b.height);
      classics.forEach(f => {
        const leftSide = f.px > W * 0.6;
        const lx = f.px + (leftSide ? -1 : 1) * (rv(f.v) + 10), ly0 = f.py - 8;
        const t = hand(lx, ly0, W < 600 ? f.t.replace("The Nightmare Before Christmas", "Nightmare") : f.t, leftSide ? "end" : "start", "hand gold").style("font-size", W < 600 ? "17px" : "21px");
        let ly = ly0, b = t.node().getBBox();
        while (hits(b) && ly > 0) { ly -= 8; t.attr("y", ly); b = t.node().getBBox(); }
        placed.push(b);
        if (ly < ly0 - 10) a.insert("path", ":first-child").attr("class", "annot-line").attr("d", `M${lx + (leftSide ? -10 : 10)},${ly + 6} L${f.px + (leftSide ? -1 : 1) * rv(f.v) * 0.7},${f.py - rv(f.v) * 0.7}`);
      });
    }
  }

  build();
  return { step(i) { step = i; render(false); }, build };
})();
scrolly("ch3", classicChart);

/* ================= Interlude: ingredient dumbbells ================= */
function drawDumbbells() {
  const wrap = d3.select("#dumbbells"); wrap.selectAll("*").remove();
  const rows = [...data.themeRatings].sort((a, b) => b.with - a.with);
  const W = Math.max(300, wrap.node().getBoundingClientRect().width), rowH = 40, m = { t: 24, r: W < 500 ? 72 : 56, b: 30, l: W < 500 ? 104 : 140 };
  const H = m.t + m.b + rows.length * rowH;
  const svg = wrap.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
  const x = d3.scaleLinear().domain([5.8, 6.7]).range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data([6, 6.2, 6.4, 6.6]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t - 8).attr("y2", H - m.b);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b + 6})`).call(d3.axisBottom(x).tickValues([6, 6.2, 6.4, 6.6]).tickFormat(d3.format(".1f")).tickSize(0)).call(g => g.select(".domain").remove());
  const g = svg.selectAll("g.row").data(rows).join("g").attr("class", "row").attr("transform", (d, i) => `translate(0,${m.t + i * rowH + rowH / 2})`);
  g.append("rect").attr("x", 0).attr("y", -rowH / 2).attr("width", W).attr("height", rowH).attr("fill", "transparent");
  g.append("text").attr("class", "label").attr("x", m.l - 16).attr("dy", "0.35em").attr("text-anchor", "end").text(d => THEME_NAME[d.theme]);
  g.append("line").attr("x1", d => x(d.without)).attr("x2", d => x(d.with)).attr("stroke", C.ink2).attr("stroke-opacity", 0.5).attr("stroke-width", 2);
  g.append("circle").attr("cx", d => x(d.without)).attr("r", 7).attr("fill", "none").attr("stroke", C.ink2).attr("stroke-width", 2);
  g.append("circle").attr("cx", d => x(d.with)).attr("r", 8).attr("fill", d => THEME_COLOR[d.theme]).attr("stroke", "#0d1424").attr("stroke-width", 2);
  g.append("text").attr("class", "label-num").attr("x", W - 4).attr("dy", "0.35em").attr("text-anchor", "end").text(d => `${d.n} films`);
  svg.append("text").attr("class", "label-num").attr("x", (m.l + W - m.r) / 2).attr("y", 10).attr("text-anchor", "middle").text("median rating /10");
  g.on("pointermove pointerdown", (ev, d) => showTip(`<b>${THEME_NAME[d.theme]}</b><span class="tt-meta">With it: ${d.with.toFixed(1)} (${d.n} films)<br>Without it: ${d.without.toFixed(1)}</span>`, ev.clientX, ev.clientY))
    .on("pointerleave", hideTip);
}

/* ================= CHAPTER IV: trim your own tree ================= */
const explorer = (() => {
  const films = data.films.map((f, i) => ({ ...f, i }));
  const state = { themes: new Set(), era: "any", kind: "any", sort: "loved", picked: null };
  const ERAS = { any: ["Any year", () => true], old: ["Before 1980", f => f.y < 1980], b: ["1980–1999", f => f.y >= 1980 && f.y < 2000], c: ["2000s", f => f.y >= 2000 && f.y < 2010], d: ["2010 on", f => f.y >= 2010] };
  const KINDS = { any: "Either", cinema: "Cinema", tv: "TV" };
  const SORTS = { loved: "Best loved", watched: "Most rated" };
  const svg = d3.select("#explore-tree");
  let matches = [];

  const themeChips = d3.select("#pick-themes").selectAll("button").data(THEMES).join("button").attr("class", "chip")
    .style("--c", t => THEME_COLOR[t]).html(t => `<span class="orn"></span>${THEME_NAME[t]}`)
    .on("click", (ev, t) => { state.themes.has(t) ? state.themes.delete(t) : state.themes.add(t); state.picked = null; update(); });
  const radio = (sel, obj, key) => d3.select(sel).selectAll("button").data(Object.keys(obj)).join("button").attr("class", "chip plain")
    .text(k => (Array.isArray(obj[k]) ? obj[k][0] : obj[k])).on("click", (ev, k) => { state[key] = k; state.picked = null; update(); });
  const eraChips = radio("#pick-era", ERAS, "era"), kindChips = radio("#pick-kind", KINDS, "kind"), sortChips = radio("#pick-sort", SORTS, "sort");

  function score(f) {
    if (!state.themes.size) return 1;
    if (!f.th) return 0;
    return f.th.filter(t => state.themes.has(t)).length;
  }
  function update() {
    themeChips.attr("aria-pressed", t => String(state.themes.has(t)));
    eraChips.attr("aria-pressed", k => String(state.era === k));
    kindChips.attr("aria-pressed", k => String(state.kind === k));
    sortChips.attr("aria-pressed", k => String(state.sort === k));
    const eraFn = ERAS[state.era][1];
    films.forEach(f => (f.score = eraFn(f) && (state.kind === "any" || f.k === state.kind) ? score(f) : 0));
    const by = state.sort === "loved" ? (a, b) => b.r - a.r || b.v - a.v : (a, b) => b.v - a.v;
    matches = films.filter(f => f.score > 0).sort((a, b) => b.score - a.score || by(a, b));
    paint();
    cards();
  }

  function build() {
    svg.selectAll("*").remove();
    const [W, H] = size(svg.node());
    const cx = W / 2, top = 34, bot = H - 40, tw = Math.min(W * 0.95, (bot - top) * 0.82);
    // fill a triangle with rows of evenly spaced lights, best-rated near the star
    let s = 30, pts = [];
    while (s > 4) {
      pts = [];
      for (let y = top + s * 1.2; y <= bot; y += s * 0.88) {
        const half = ((y - top) / (bot - top)) * tw / 2 - s * 0.4, n = Math.floor((2 * half) / s) + 1;
        const off = (2 * half - (n - 1) * s) / 2;
        for (let k = 0; k < n; k++) pts.push([cx - half + off + k * s, y]);
      }
      if (pts.length >= films.length) break;
      s -= 0.25;
    }
    const order = [...films].sort((a, b) => b.r - a.r || b.v - a.v);
    order.forEach((f, i) => { f.px = pts[i][0]; f.py = pts[i][1]; });
    const used = pts.slice(0, films.length);
    const hull = d3.polygonHull(used.map(p => [p[0], p[1] - s]).concat([[cx, top - 6]]));
    svg.append("path").attr("d", `M${hull.join("L")}Z`).attr("fill", "#143326").attr("stroke", "#1e4a37").attr("stroke-width", s * 1.4).attr("stroke-linejoin", "round");
    const lastY = d3.max(used, p => p[1]);
    svg.append("rect").attr("x", cx - tw * 0.05).attr("y", lastY + s * 0.8).attr("width", tw * 0.1).attr("height", Math.max(18, H - lastY - s * 0.8 - 8)).attr("fill", "#3a2418");
    svg.append("path").attr("d", d3.symbol().type(d3.symbolStar).size(500)()).attr("transform", `translate(${cx},${top})`).attr("fill", C.gold).style("filter", "drop-shadow(0 0 10px #f2c45c)");
    if (W > 520) {
      svg.append("text").attr("class", "hand").attr("x", cx + 34).attr("y", top + 8).text("best loved near the star");
    }
    const g = svg.append("g").attr("class", "tree-lights").selectAll("g").data(films).join("g").attr("transform", f => `translate(${f.px},${f.py})`);
    g.append("circle").attr("class", "glow").attr("r", s * 0.75).style("filter", "blur(3px)");
    g.append("circle").attr("class", "core").attr("r", Math.max(1.6, s * 0.3));
    svg.append("circle").attr("class", "picked-ring").attr("r", s * 1.4).attr("fill", "none").attr("stroke", C.gold).attr("stroke-width", 2).attr("opacity", 0);
    hoverLayer(svg, films, filmTip, Math.max(12, s));
    svg.on("click", ev => {
      const [mx, my] = d3.pointer(ev), f = d3.least(films, f => Math.hypot(f.px - mx, f.py - my));
      if (f && Math.hypot(f.px - mx, f.py - my) < Math.max(12, s)) { state.picked = f; paint(); cards(); }
    });
    paint();
  }

  function paint() {
    const lights = svg.select(".tree-lights").selectAll("g");
    const maxScore = d3.max(matches, f => f.score) || 1;
    lights.select(".core").transition().duration(dur(250))
      .attr("fill", f => (f.score ? (f.score === maxScore && state.themes.size > 1 ? C.red : f.th?.length ? THEME_COLOR[f.th.find(t => state.themes.has(t)) || f.th[0]] : C.gold) : C.dim));
    lights.select(".glow").transition().duration(dur(250))
      .attr("fill", f => (f.score ? C.gold : "transparent")).attr("opacity", f => (f.score ? 0.35 : 0));
    const ring = svg.select(".picked-ring");
    if (state.picked) {
      ring.attr("cx", state.picked.px).attr("cy", state.picked.py).attr("opacity", 1).attr("r", 30)
        .transition().duration(dur(500)).ease(d3.easeCubicOut).attr("r", 10);
    } else ring.attr("opacity", 0);
    const n = matches.length;
    const msg = state.picked ? `The snow globe says: ${state.picked.t} (${state.picked.y})`
      : n === 0 ? "Nothing on the tree fits all of that." : state.themes.size ? `${fmt(n)} films have ${state.themes.size > 1 ? "at least one of those" : "that ingredient"}` : `${fmt(n)} films on the tree`;
    document.getElementById("match-count").textContent = msg;
  }

  function cards() {
    const list = matches.slice(0, 12);
    if (state.picked && !list.includes(state.picked)) list.unshift(state.picked), list.length = Math.min(list.length, 12);
    else if (state.picked) list.splice(list.indexOf(state.picked), 1), list.unshift(state.picked);
    const wrap = d3.select("#results");
    wrap.selectAll(".results-empty").remove();
    if (!list.length) {
      wrap.selectAll(".film").remove();
      wrap.append("p").attr("class", "results-empty").text("No films match. Try another era.");
      return;
    }
    wrap.selectAll(".film").data(list, f => f.i).join(enter => enter.append("button").attr("class", "film"))
      .classed("picked", f => f === state.picked)
      .on("click", (ev, f) => { state.picked = f; paint(); cards(); })
      .html(f => {
        const meta = [f.y, f.k === "tv" ? "TV movie" : f.k === "cinema" ? "Film" : f.k === "video" ? "Home video" : "", f.d].filter(Boolean).join(" · ");
        const tags = (f.th || []).map(t => `<span class="${state.themes.has(t) ? "hit" : ""}">${THEME_NAME[t]}</span>`).join("");
        return `<p class="film-title">${f.t}</p><p class="film-meta">${meta}</p><p class="film-band">${band(f.r)}</p><div class="film-tags">${tags}</div>`;
      })
      .order();
  }

  document.getElementById("globe").addEventListener("click", () => {
    const pool = matches.slice(0, Math.max(30, Math.ceil(matches.length / 3)));
    if (!pool.length) return;
    let f; do { f = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && f === state.picked);
    state.picked = f;
    paint(); cards();
  });

  update(); build();
  return { build };
})();

/* ---------------- first paint & resize ---------------- */
drawHeroLights();
drawDumbbells();
let lastW = innerWidth;
addEventListener("resize", () => {
  clearTimeout(window.__rz);
  window.__rz = setTimeout(() => {
    drawHeroLights();
    if (Math.abs(innerWidth - lastW) < 40) return; // mobile URL-bar resizes only change height
    lastW = innerWidth;
    snowChart.build(); treeChart.build(); classicChart.build(); drawDumbbells(); explorer.build();
  }, 200);
});
