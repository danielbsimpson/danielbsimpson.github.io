/**
 * charts.js — Reusable chart creation utilities.
 *
 * Exports:
 *   makeBarChart(container, labels, values, opts)   -> Chart.js instance
 *   makeLineChart(container, series, opts)          -> Chart.js instance
 *   makeDonutChart(container, labels, values, opts) -> Chart.js instance
 *   makeGroupedBarChart(container, groups, opts)    -> Chart.js instance
 *   makeHeatmap(container, data, opts)              -> D3 SVG
 *   makeSankey(container, nodes, links, opts)       -> D3 SVG
 *   makeScatter(container, series, opts)            -> D3 SVG
 *   destroyChart(chart)                             -> void
 *   htmlTable(cols, rows)                           -> HTMLElement
 *   el(tag, cls, text)                              -> HTMLElement
 *   sectionHeader(text)                             -> HTMLElement
 *   sectionCaption(text)                            -> HTMLElement
 *   divider()                                       -> HTMLElement
 *   statTile(icon, name, value)                 -> HTMLElement
 *   tileGroup(title, tiles)                         -> HTMLElement
 *   metricTile(label, value)                        -> HTMLElement
 *   recordTile(icon, player, metric, round, bg, accentColor) -> HTMLElement
 *   expander(header, content)                       -> HTMLElement
 */

export const ACCENT  = '#cefe69';
export const PALETTE = [
  '#cefe69', '#ffd166', '#ef476f', '#bca5ff', '#06d6a0',
  '#f4a261', '#e76f51', '#a8dadc', '#c77dff', '#ff6b6b',
  '#4ecdc4', '#ffe66d', '#ff9f1c', '#2ec4b6', '#e71d36',
];
export const BUCKET_COLORS = ['#cefe69', '#ffd166', '#ef476f', '#888888'];

const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false, labels: { color: '#ccc' } },
    tooltip: {
      backgroundColor: 'rgba(15,18,27,.95)',
      titleColor: '#dde1ea',
      bodyColor: '#b4b1c4',
      borderColor: '#2e3340',
      borderWidth: 1,
    },
  },
  scales: {
    x: { ticks: { color: '#b4b1c4' }, grid: { color: 'rgba(255,255,255,.05)' } },
    y: { ticks: { color: '#b4b1c4' }, grid: { color: 'rgba(255,255,255,.05)' } },
  },
};

// ── DOM helpers ───────────────────────────────────────────────────────────

export function el(tag, cls = '', text = '') {
  const e = document.createElement(tag);
  if (cls)  e.className   = cls;
  if (text) e.textContent = text;
  return e;
}

export function sectionHeader(text) { return el('h3', 'section-header', text); }
export function sectionCaption(text) { return el('p', 'section-caption', text); }
export function divider() { return el('hr', 'section-divider'); }

export function statTile(icon, name, value) {
  const tile = el('div', 'stat-tile');
  tile.innerHTML = `<span class="tile-icon">${icon}</span><span class="tile-name">${esc(name)}</span><span class="tile-value">${esc(value)}</span>`;
  return tile;
}

export function tileGroup(title, tiles) {
  const g = el('div', 'tile-group');
  const h = el('div', 'tile-group-title', title);
  g.appendChild(h);
  tiles.forEach(t => g.appendChild(t));
  return g;
}

export function metricTile(label, value, tag = null) {
  const d = el('div', 'metric-tile');
  const tagHtml = tag ? `<span class="metric-tag">${esc(tag)}</span>` : '';
  d.innerHTML = `<div class="metric-label">${esc(label)}</div><div class="metric-value">${esc(String(value))}${tagHtml}</div>`;
  return d;
}

export function recordTile(icon, player, metric, round, bg = '#1a2a1a', accentColor = ACCENT) {
  const d = el('div', 'record-tile');
  d.style.background = `color-mix(in srgb, ${bg} 28%, var(--bg-card))`;
  d.innerHTML =
    `<div class="record-tile-icon">${icon}</div>` +
    `<div class="record-tile-player">${esc(player)}</div>` +
    `<div class="record-tile-metric" style="color:${accentColor}">${esc(metric)}</div>` +
    `<div class="record-tile-round">${esc(round)}</div>`;
  return d;
}

export function expander(headerText, contentEl) {
  const wrap = el('div', 'expander');
  const head = el('button', 'expander-header');
  head.setAttribute('aria-expanded', 'false');
  head.innerHTML = `<span>${esc(headerText)}</span><span class="expander-chevron">▼</span>`;
  const body = el('div', 'expander-body');
  body.appendChild(contentEl);
  wrap.appendChild(head);
  wrap.appendChild(body);
  head.addEventListener('click', () => {
    head.setAttribute('aria-expanded', wrap.classList.toggle('open'));
  });
  return wrap;
}

export function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Chart containers ──────────────────────────────────────────────────────

function chartWrap(title) {
  const wrap = el('div', 'chart-container');
  if (title) wrap.appendChild(el('div', 'chart-title', title));
  return wrap;
}

function canvasInWrap(wrap, height = 300) {
  // Chart.js with responsive:true + maintainAspectRatio:false reads the *parent*
  // container size. Without a fixed-height intermediate div the chart grows in a
  // resize loop. The sizer div breaks that cycle.
  const sizer = document.createElement('div');
  sizer.style.position = 'relative';
  sizer.style.width    = '100%';
  sizer.style.height   = height + 'px';
  const c = document.createElement('canvas');
  sizer.appendChild(c);
  wrap.appendChild(sizer);
  return c;
}

// ── Bar chart (Chart.js) ──────────────────────────────────────────────────

export function makeBarChart(container, labels, values, opts = {}) {
  const height  = opts.height || Math.max(320, labels.length * 32 + 80);
  const wrap    = chartWrap(opts.title || '');
  const canvas  = canvasInWrap(wrap, height);
  container.appendChild(wrap);

  const color    = opts.color || ACCENT;
  const isHoriz  = opts.horizontal !== false;

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: Array.isArray(color) ? color : labels.map(() => color),
        borderWidth: 0,
        borderRadius: 5,
        maxBarThickness: 26,
      }],
    },
    options: {
      ...CHART_DEFAULTS,
      indexAxis: isHoriz ? 'y' : 'x',
      maintainAspectRatio: false,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: ctx => ` ${ctx.formattedValue}${opts.unit ? ' ' + opts.unit : ''}`,
          },
        },
      },
      scales: isHoriz
        ? {
            x: { ...CHART_DEFAULTS.scales.x, title: { display: !!opts.xLabel, text: opts.xLabel || '', color: '#b4b1c4' } },
            y: {
              ...CHART_DEFAULTS.scales.y,
              ticks: {
                color: '#b4b1c4', autoSkip: false,
                callback(value) {
                  const label = this.getLabelForValue(value);
                  const limit = Math.max(12, Math.floor(this.chart.width / 18));
                  return label.length > limit ? label.slice(0, limit - 1) + '…' : label;
                },
              },
            },
          }
        : {
            x: { ...CHART_DEFAULTS.scales.x, ticks: { color: '#b4b1c4', maxRotation: 45 } },
            y: { ...CHART_DEFAULTS.scales.y },
          },
    },
  });

  return chart;
}

// ── Grouped bar chart ─────────────────────────────────────────────────────

export function makeGroupedBarChart(container, players, datasets, opts = {}) {
  // datasets: [{label, data, color}]
  const wrap   = chartWrap(opts.title || '');
  const canvas = canvasInWrap(wrap, opts.height || 320);
  container.appendChild(wrap);

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: players,
      datasets: datasets.map(d => ({
        label: d.label,
        data:  d.data,
        backgroundColor: d.color,
        borderWidth: 0,
        borderRadius: 5,
        maxBarThickness: 26,
      })),
    },
    options: {
      ...CHART_DEFAULTS,
      maintainAspectRatio: false,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: {
          display: true,
          labels: { color: '#ccc', boxWidth: 12 },
        },
      },
      scales: {
        x: { ...CHART_DEFAULTS.scales.x, ticks: { maxRotation: 45, color: '#b4b1c4' } },
        y: { ...CHART_DEFAULTS.scales.y, title: { display: !!opts.yLabel, text: opts.yLabel || '', color: '#b4b1c4' } },
      },
    },
  });
  return chart;
}

// ── Combo chart (bars + line, dual axis) ───────────────────────────────────

export function makeComboChart(container, labels, bars, line, opts = {}) {
  // bars: {label, data, color}  — primary value axis
  // line: {label, data, color}  — secondary value axis
  const isHoriz = opts.horizontal !== false;
  const height  = opts.height || Math.max(340, labels.length * 26 + 100);
  const wrap    = chartWrap(opts.title || '');
  const canvas  = canvasInWrap(wrap, height);
  container.appendChild(wrap);

  const barAxis  = isHoriz ? 'xBar'  : 'yBar';
  const lineAxis = isHoriz ? 'xLine' : 'yLine';
  const lollipop = !!opts.lollipop;
  const lineColor = line.color || '#7ec8e3';

  // Which value axis to display: 'bar', 'line', or undefined (both)
  const showAxis    = opts.showAxis;
  const barVisible  = !showAxis || showAxis === 'bar';
  const lineVisible = !showAxis || showAxis === 'line';
  const soleLine    = lineVisible && !barVisible;

  const valueScale = (id, position, color, drawGrid, display) => ({
    ...(isHoriz ? CHART_DEFAULTS.scales.x : CHART_DEFAULTS.scales.y),
    position,
    display,
    beginAtZero: true,
    grid: drawGrid ? undefined : { drawOnChartArea: false },
    title: { display: true, text: id, color },
  });

  // Draws the lollipop "stems" from the plot baseline to each point.
  const stemPlugin = {
    id: 'lollipopStems',
    afterDatasetsDraw(chart) {
      const meta = chart.getDatasetMeta(1);
      if (!meta || meta.hidden) return;
      const area = chart.chartArea;
      const base = isHoriz ? area.left : area.bottom;
      const ctx  = chart.ctx;
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth   = 2;
      meta.data.forEach(pt => {
        ctx.beginPath();
        if (isHoriz) { ctx.moveTo(base, pt.y); ctx.lineTo(pt.x, pt.y); }
        else         { ctx.moveTo(pt.x, base); ctx.lineTo(pt.x, pt.y); }
        ctx.stroke();
      });
      ctx.restore();
    },
  };

  const chart = new Chart(canvas, {
    plugins: lollipop ? [stemPlugin] : [],
    data: {
      labels,
      datasets: [
        {
          type: 'bar',
          label: bars.label,
          data: bars.data,
          backgroundColor: bars.color || ACCENT,
          borderWidth: 0,
          borderRadius: 5,
        maxBarThickness: 26,
          [isHoriz ? 'xAxisID' : 'yAxisID']: barAxis,
          order: 2,
        },
        {
          type: 'line',
          label: line.label,
          data: line.data,
          borderColor: lineColor,
          backgroundColor: lineColor,
          showLine: !lollipop,
          borderWidth: 2,
          pointRadius: lollipop ? 5 : 3,
          pointHoverRadius: lollipop ? 7 : 5,
          tension: 0.3,
          [isHoriz ? 'xAxisID' : 'yAxisID']: lineAxis,
          order: 1,
        },
      ],
    },
    options: {
      ...CHART_DEFAULTS,
      indexAxis: isHoriz ? 'y' : 'x',
      maintainAspectRatio: false,
      // Match the interaction axis to the index axis so hover hit-testing
      // uses the correct coordinate (Chart.js defaults 'index' mode to axis 'x').
      interaction: { mode: 'index', intersect: false, axis: isHoriz ? 'y' : 'x' },
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: true, labels: { color: '#ccc', boxWidth: 12 } },
      },
      scales: isHoriz
        ? {
            y: { ...CHART_DEFAULTS.scales.y, ticks: { color: '#b4b1c4', autoSkip: false } },
            [barAxis]:  valueScale(bars.label, 'bottom', bars.color || ACCENT, barVisible, barVisible),
            [lineAxis]: valueScale(line.label, soleLine ? 'bottom' : 'top', lineColor, soleLine, lineVisible),
          }
        : {
            x: { ...CHART_DEFAULTS.scales.x, ticks: { color: '#b4b1c4', maxRotation: 45, minRotation: 45, autoSkip: false } },
            [barAxis]:  valueScale(bars.label, 'left', bars.color || ACCENT, barVisible, barVisible),
            [lineAxis]: valueScale(line.label, soleLine ? 'left' : 'right', lineColor, soleLine, lineVisible),
          },
    },
  });
  return chart;
}

// ── Stacked bar chart ─────────────────────────────────────────────────────

export function makeStackedBarChart(container, labels, datasets, opts = {}) {
  const wrap   = chartWrap(opts.title || '');
  const canvas = canvasInWrap(wrap, opts.height || 320);
  container.appendChild(wrap);

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: datasets.map(d => ({
        label: d.label,
        data:  d.data,
        backgroundColor: d.color,
        borderWidth: 0,
      })),
    },
    options: {
      ...CHART_DEFAULTS,
      maintainAspectRatio: false,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: true, labels: { color: '#ccc', boxWidth: 12 } },
      },
      scales: {
        x: {
          ...CHART_DEFAULTS.scales.x,
          stacked: true,
          ticks: { color: '#b4b1c4', maxRotation: 45 },
        },
        y: {
          ...CHART_DEFAULTS.scales.y,
          stacked: true,
          max: opts.maxY || undefined,
          title: { display: !!opts.yLabel, text: opts.yLabel || '', color: '#b4b1c4' },
        },
      },
    },
  });
  return chart;
}

// ── Line chart (Chart.js) ─────────────────────────────────────────────────

export function makeLineChart(container, roundLabels, series, opts = {}) {
  // series: [{player, rounds: [{round, points}]}]
  // opts.visiblePlayers: Set<string> — players shown by default; others start hidden
  const wrap   = chartWrap(opts.title || '');
  const canvas = canvasInWrap(wrap, opts.height || 340);
  container.appendChild(wrap);

  const showLine = opts.showLine !== false;
  const visiblePlayers = opts.visiblePlayers || null; // null = show all
  const datasets = series.map((s, i) => ({
    label:            s.player,
    data:             roundLabels.map(r => {
      const found = s.rounds.find(x => x.round === r);
      return found != null ? found.points : null;
    }),
    borderColor:      PALETTE[i % PALETTE.length],
    backgroundColor:  PALETTE[i % PALETTE.length] + '33',
    pointRadius:      showLine ? 4 : 6,
    pointHoverRadius: 8,
    tension:          0.3,
    spanGaps:         true,
    showLine,
    borderWidth:      showLine ? 2 : 0,
    hidden:           visiblePlayers ? !visiblePlayers.has(s.player) : false,
  }));

  const chart = new Chart(canvas, {
    type: 'line',
    data: { labels: roundLabels, datasets },
    options: {
      ...CHART_DEFAULTS,
      maintainAspectRatio: false,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: true, labels: { color: '#ccc', boxWidth: 12, usePointStyle: true } },
      },
      scales: {
        x: { ...CHART_DEFAULTS.scales.x, ticks: { color: '#b4b1c4', maxRotation: 45 } },
        y: { ...CHART_DEFAULTS.scales.y },
      },
    },
  });
  return chart;
}

// ── Donut chart ───────────────────────────────────────────────────────────

export function makeDonutChart(container, labels, values, colors, opts = {}) {
  const wrap   = chartWrap(opts.title || '');
  const canvas = canvasInWrap(wrap, opts.height || 320);
  container.appendChild(wrap);

  const chart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: colors, borderWidth: 0 }],
    },
    options: {
      maintainAspectRatio: false,
      cutout: '55%',
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: {
          display: true,
          position: 'bottom',
          labels: { color: '#ccc', boxWidth: 12 },
        },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.formattedValue} pts (${
              Math.round(ctx.parsed / ctx.dataset.data.reduce((a, b) => a + b, 0) * 1000) / 10
            }%)`,
          },
        },
      },
    },
  });
  return chart;
}

// ── D3 heatmap ────────────────────────────────────────────────────────────

function positionTooltip(tooltip, event) {
  const left = Math.min(event.clientX + 12, window.innerWidth - tooltip.offsetWidth - 8);
  const top = event.clientY - tooltip.offsetHeight - 12;
  tooltip.style.left = Math.max(8, left) + 'px';
  tooltip.style.top = (top > 0 ? top : event.clientY + 12) + 'px';
}

export function makeHeatmap(container, rowLabels, colLabels, matrix, opts = {}) {
  /**
   * matrix[i][j] = value for row i, col j
   * colLabels, rowLabels are arrays
   */
  const MARGIN   = { top: 30, right: 20, bottom: 110, left: 120 };
  const cellW    = opts.cellW || 44;
  const cellH    = opts.cellH || 28;
  const width    = cellW * colLabels.length + MARGIN.left + MARGIN.right;
  const height   = cellH * rowLabels.length + MARGIN.top  + MARGIN.bottom;

  const wrap = el('div', 'd3-container');
  container.appendChild(wrap);

  // Tooltip
  let tooltip = document.querySelector('.d3-tooltip');
  if (!tooltip) {
    tooltip = el('div', 'd3-tooltip');
    tooltip.style.display = 'none';
    document.body.appendChild(tooltip);
  }

  const svg = d3.select(wrap)
    .append('svg')
    .attr('width',  width)
    .attr('height', height);

  const g = svg.append('g').attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

  const xScale = d3.scaleBand().domain(colLabels).range([0, cellW * colLabels.length]).padding(0.04);
  const yScale = d3.scaleBand().domain(rowLabels).range([0, cellH * rowLabels.length]).padding(0.04);

  const flat  = matrix.flat().filter(v => v != null);
  const [vMin, vMax] = d3.extent(flat);
  const colorScale = d3.scaleLinear()
    .domain([vMin, vMax])
    .range(opts.colorRange || ['#0a1f14', ACCENT]);

  // Cells
  rowLabels.forEach((row, ri) => {
    colLabels.forEach((col, ci) => {
      const val = matrix[ri][ci];
      if (val == null) return;
      g.append('rect')
        .attr('x',      xScale(col))
        .attr('y',      yScale(row))
        .attr('width',  xScale.bandwidth())
        .attr('height', yScale.bandwidth())
        .attr('rx', 2).attr('ry', 2)
        .attr('fill', colorScale(val))
        .on('mouseover', (event) => {
          tooltip.style.display = 'block';
          tooltip.textContent = `${row} × ${col}: ${val}`;
        })
        .on('mousemove', event => positionTooltip(tooltip, event))
        .on('mouseleave', () => { tooltip.style.display = 'none'; });

      // Cell value label if cell big enough
      if (cellW >= 30 && cellH >= 20) {
        g.append('text')
          .attr('x', xScale(col) + xScale.bandwidth() / 2)
          .attr('y', yScale(row) + yScale.bandwidth() / 2 + 4)
          .attr('text-anchor', 'middle')
          .attr('font-size', '10px')
          .attr('pointer-events', 'none')
          .attr('fill', d3.lab(colorScale(val)).l > 50 ? '#101014' : '#fff')
          .text(val);
      }
    });
  });

  // X axis
  g.append('g')
    .attr('transform', `translate(0,${cellH * rowLabels.length})`)
    .call(d3.axisBottom(xScale).tickSize(0))
    .selectAll('text')
    .attr('fill', '#b4b1c4')
    .attr('font-size', '10px')
    .attr('transform', 'rotate(-35)')
    .attr('text-anchor', 'end')
    .attr('dy', '-0.3em');

  g.select('.domain').attr('stroke', 'none');

  // Y axis
  g.append('g')
    .call(d3.axisLeft(yScale).tickSize(0))
    .selectAll('text')
    .attr('fill', '#b4b1c4')
    .attr('font-size', '11px');

  g.selectAll('.domain').attr('stroke', 'none');

  if (opts.title) {
    svg.append('text')
      .attr('x', width / 2)
      .attr('y', 18)
      .attr('text-anchor', 'middle')
      .attr('fill', '#b4b1c4')
      .attr('font-size', '12px')
      .text(opts.title);
  }

  return svg;
}

// ── D3 Sankey ─────────────────────────────────────────────────────────────

export function makeSankey(container, nodes, links, opts = {}) {
  /**
   * nodes: [{id, name, color?, x?}]
   * links: [{source: id, target: id, value, color?}]
   */
  const width  = opts.width  || 700;
  const height = Math.max(opts.height || 400, nodes.length * 22 + 60);
  const MARGIN = { top: 10, right: 30, bottom: 10, left: 30 };

  const wrap = el('div', 'd3-container');
  wrap.style.overflowX = 'auto';
  container.appendChild(wrap);

  const svg = d3.select(wrap)
    .append('svg')
    .attr('width',  Math.max(width,  400))
    .attr('height', height);

  const { sankey, sankeyLinkHorizontal } = d3;

  const sk = sankey()
    .nodeId(d => d.id)
    .nodeWidth(14)
    .nodePadding(opts.nodePadding || 10)
    .extent([
      [MARGIN.left,  MARGIN.top],
      [width - MARGIN.right, height - MARGIN.bottom],
    ]);

  // Deep-copy nodes/links so d3-sankey can mutate them
  const graph = sk({
    nodes: nodes.map(n => ({ ...n })),
    links: links.map(l => ({ ...l })),
  });

  // Tooltip
  let tooltip = document.querySelector('.d3-tooltip');
  if (!tooltip) {
    tooltip = el('div', 'd3-tooltip');
    tooltip.style.display = 'none';
    document.body.appendChild(tooltip);
  }

  // Links
  svg.append('g')
    .selectAll('path')
    .data(graph.links)
    .join('path')
    .attr('d', sankeyLinkHorizontal())
    .attr('stroke',       d => d.color || 'rgba(100,100,100,.3)')
    .attr('stroke-width', d => Math.max(1, d.width))
    .attr('fill',         'none')
    .attr('opacity',      0.6)
    .on('mouseover', (event, d) => {
      tooltip.style.display = 'block';
      tooltip.textContent   = `${d.source.name} → ${d.target.name}: ${d.value}`;
    })
    .on('mousemove', event => positionTooltip(tooltip, event))
    .on('mouseleave', () => { tooltip.style.display = 'none'; });

  // Nodes
  const nodeG = svg.append('g').selectAll('g').data(graph.nodes).join('g');

  nodeG.append('rect')
    .attr('x',      d => d.x0)
    .attr('y',      d => d.y0)
    .attr('height', d => Math.max(1, d.y1 - d.y0))
    .attr('width',  d => d.x1 - d.x0)
    .attr('fill',   d => d.color || ACCENT)
    .attr('rx', 2).attr('ry', 2)
    .on('mouseover', (event, d) => {
      tooltip.style.display = 'block';
      tooltip.textContent   = `${d.name}: ${d.value}`;
    })
    .on('mousemove', event => positionTooltip(tooltip, event))
    .on('mouseleave', () => { tooltip.style.display = 'none'; });

  // Labels
  nodeG.append('text')
    .attr('x',             d => d.x0 < width / 2 ? d.x1 + 6 : d.x0 - 6)
    .attr('y',             d => (d.y1 + d.y0) / 2)
    .attr('dy',            '0.35em')
    .attr('text-anchor',   d => d.x0 < width / 2 ? 'start' : 'end')
    .attr('fill',          '#ccc')
    .attr('font-size',     '11px')
    .text(d => d.name);

  return svg;
}

// ── D3 scatter ────────────────────────────────────────────────────────────

export function makeScatter(container, series, opts = {}) {
  /**
   * series: [{player, color, points: [{x, y, label}]}]
   */
  const MARGIN = { top: 20, right: 20, bottom: 60, left: 60 };
  const width  = (opts.width  || 700) - MARGIN.left - MARGIN.right;
  const height = (opts.height || 400) - MARGIN.top  - MARGIN.bottom;

  const wrap = el('div', 'd3-container');
  container.appendChild(wrap);

  const allPts = series.flatMap(s => s.points);

  const xScale = d3.scaleLinear()
    .domain(d3.extent(allPts, d => d.x)).nice()
    .range([0, width]);
  const yScale = d3.scaleLinear()
    .domain(d3.extent(allPts, d => d.y)).nice()
    .range([height, 0]);

  const svg = d3.select(wrap).append('svg')
    .attr('width',  width  + MARGIN.left + MARGIN.right)
    .attr('height', height + MARGIN.top  + MARGIN.bottom);

  const g = svg.append('g').attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

  // Grid lines
  g.append('g').attr('class', 'grid')
    .call(d3.axisLeft(yScale).tickSize(-width).tickFormat(''))
    .selectAll('line').attr('stroke', 'rgba(255,255,255,.05)');
  g.select('.grid .domain').remove();

  // Zero line
  if (opts.showZeroLine) {
    g.append('line').attr('x1', xScale(0)).attr('x2', xScale(0))
      .attr('y1', 0).attr('y2', height).attr('stroke', '#888').attr('stroke-dasharray', '4,4');
  }

  // Let tooltip be shared
  let tooltip = document.querySelector('.d3-tooltip');
  if (!tooltip) {
    tooltip = el('div', 'd3-tooltip');
    tooltip.style.display = 'none';
    document.body.appendChild(tooltip);
  }

  // Points
  series.forEach(s => {
    g.selectAll(null)
      .data(s.points)
      .join('circle')
      .attr('cx', d => xScale(d.x))
      .attr('cy', d => yScale(d.y))
      .attr('r',  5)
      .attr('fill', s.color || ACCENT)
      .attr('opacity', 0.75)
      .on('mouseover', (event, d) => {
        tooltip.style.display = 'block';
        tooltip.textContent   = `${s.player}\n${d.round || ''}\n${opts.xLabel || 'x'}: ${Math.round(d.x * 10) / 10}\n${opts.yLabel || 'y'}: ${Math.round(d.y * 10) / 10}`;
      })
      .on('mousemove', event => positionTooltip(tooltip, event))
      .on('mouseleave', () => { tooltip.style.display = 'none'; });
  });

  // Axes
  g.append('g').attr('transform', `translate(0,${height})`)
    .call(d3.axisBottom(xScale))
    .selectAll('text').attr('fill', '#b4b1c4');
  g.append('g')
    .call(d3.axisLeft(yScale))
    .selectAll('text').attr('fill', '#b4b1c4');

  g.selectAll('.domain').attr('stroke', '#2e3340');

  // Axis labels
  if (opts.xLabel) {
    g.append('text').attr('x', width / 2).attr('y', height + 44)
      .attr('text-anchor', 'middle').attr('fill', '#b4b1c4').attr('font-size', '11px')
      .text(opts.xLabel);
  }
  if (opts.yLabel) {
    g.append('text').attr('transform', 'rotate(-90)').attr('x', -height / 2).attr('y', -46)
      .attr('text-anchor', 'middle').attr('fill', '#b4b1c4').attr('font-size', '11px')
      .text(opts.yLabel);
  }

  // Legend
  if (series.length > 1) {
    const legend = g.append('g').attr('transform', `translate(${width - 10}, 0)`);
    series.forEach((s, i) => {
      const row = legend.append('g').attr('transform', `translate(0,${i * 18})`);
      row.append('circle').attr('r', 5).attr('fill', s.color || ACCENT);
      row.append('text').attr('x', 8).attr('dy', '.35em').attr('fill', '#ccc').attr('font-size', '10px').text(s.player);
    });
  }

  return svg;
}

// ── HTML table ────────────────────────────────────────────────────────────

export function htmlTable(cols, rows) {
  /**
   * cols: ['Col1', 'Col2', ...]
   * rows: [{Col1: val, Col2: val, ...}]
   * Click any column header to sort ascending/descending.
   */
  const wrap = el('div', 'data-table-wrap');
  const tbl  = el('table', 'data-table');
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');

  let sortCol = null;
  let sortAsc = true;
  let currentRows = [...rows];

  function isNumeric(val) {
    if (val == null || val === '') return false;
    return !isNaN(Number(val));
  }

  function renderBody() {
    const tbody = tbl.querySelector('tbody') || document.createElement('tbody');
    tbody.innerHTML = '';
    currentRows.forEach(row => {
      const tr = document.createElement('tr');
      cols.forEach(c => {
        const td = document.createElement('td');
        td.textContent = row[c] != null ? String(row[c]) : '';
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    if (!tbl.querySelector('tbody')) tbl.appendChild(tbody);
  }

  function sortBy(col) {
    if (sortCol === col) {
      sortAsc = !sortAsc;
    } else {
      sortCol = col;
      sortAsc = true;
    }

    // Detect if the column is numeric by checking first non-empty value
    const sample = rows.find(r => r[col] != null && r[col] !== '');
    const numeric = sample != null && isNumeric(sample[col]);

    currentRows.sort((a, b) => {
      let va = a[col] != null ? a[col] : '';
      let vb = b[col] != null ? b[col] : '';
      let cmp;
      if (numeric) {
        cmp = Number(va) - Number(vb);
      } else {
        cmp = String(va).localeCompare(String(vb), undefined, { sensitivity: 'base' });
      }
      return sortAsc ? cmp : -cmp;
    });

    // Update header indicators
    headerRow.querySelectorAll('th').forEach(th => {
      const arrow = th.querySelector('.sort-arrow');
      if (th.dataset.col === col) {
        arrow.textContent = sortAsc ? ' ▲' : ' ▼';
      } else {
        arrow.textContent = '';
      }
    });

    renderBody();
  }

  cols.forEach(c => {
    const th = document.createElement('th');
    th.dataset.col = c;
    th.style.cursor = 'pointer';
    th.style.userSelect = 'none';
    th.innerHTML = esc(c) + '<span class="sort-arrow"></span>';
    th.addEventListener('click', () => sortBy(c));
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  tbl.appendChild(thead);

  renderBody();

  wrap.appendChild(tbl);
  return wrap;
}

export function destroyChart(chart) {
  if (chart && typeof chart.destroy === 'function') chart.destroy();
}
