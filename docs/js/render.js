import { fmt } from './utils.js';

export function renderMetrics(currentResult) {
  const t = currentResult.totals;
  document.getElementById('m-actual-ult').textContent = fmt(t.actual_ultimate);
  document.getElementById('m-actual-ibnr').textContent = fmt(t.actual_ibnr);
  document.getElementById('m-cl-ult').textContent = fmt(t.cl_ultimate);
  document.getElementById('m-bf-ult').textContent = fmt(t.bf_ultimate);
  document.getElementById('m-cl-ibnr').textContent = fmt(t.cl_ibnr);
  document.getElementById('m-bf-ibnr').textContent = fmt(t.bf_ibnr);

  const els = ['m-cl-ult', 'm-bf-ult', 'm-cl-ibnr', 'm-bf-ibnr'];
  els.forEach(id => {
    const el = document.getElementById(id);
    el.className = 'metric-value';
    el.closest('.metric').classList.remove('closest');
  });

  const clErr = Math.abs(t.cl_ultimate - t.actual_ultimate);
  const bfErr = Math.abs(t.bf_ultimate - t.actual_ultimate);

  if (clErr <= bfErr) {
    document.getElementById('m-cl-ult').classList.add('accent');
    document.getElementById('m-cl-ult').closest('.metric').classList.add('closest');
    document.getElementById('m-cl-ibnr').classList.add('accent');
    document.getElementById('m-cl-ibnr').closest('.metric').classList.add('closest');
  } else {
    document.getElementById('m-bf-ult').classList.add('accent');
    document.getElementById('m-bf-ult').closest('.metric').classList.add('closest');
    document.getElementById('m-bf-ibnr').classList.add('accent');
    document.getElementById('m-bf-ibnr').closest('.metric').classList.add('closest');
  }
}

export function renderRawData(currentResult) {
  const tri = currentResult.triangle_full || currentResult.triangle;
  if (!tri || tri.length === 0) return;

  const lags = Object.keys(tri[0]).filter(k => k !== 'AccidentYear');

  const rows = [];
  tri.forEach(row => {
    lags.forEach(lag => {
      if (row[lag] !== null) {
        rows.push({
          ay: row.AccidentYear,
          devYear: row.AccidentYear + parseInt(lag) - 1,
          lag: parseInt(lag),
          cumPaid: row[lag],
        });
      }
    });
  });

  rows.sort((a, b) => a.ay - b.ay || a.lag - b.lag);

  const stats = document.getElementById('raw-data-stats');
  stats.innerHTML =
    `Rows: <span>${rows.length}</span> &nbsp;&middot;&nbsp; ` +
    `Accident years: <span>${tri.length}</span> &nbsp;&middot;&nbsp; ` +
    `Dev lags: <span>${lags.length}</span>`;

  let html = `<table class="raw-data"><thead><tr>
    <th>AY</th><th>Dev Year</th><th>Dev Lag</th><th>Cum Paid Loss</th>
  </tr></thead><tbody>`;

  rows.forEach(r => {
    html += `<tr>
      <td>${r.ay}</td><td>${r.devYear}</td><td>${r.lag}</td><td>${fmt(r.cumPaid)}</td>
    </tr>`;
  });

  html += '</tbody></table>';
  document.getElementById('raw-data-table').innerHTML = html;
}

export function renderTriangle(currentResult, triangleMode) {
  const observed = currentResult.triangle;
  if (!observed || observed.length === 0) return;

  const triSource = triangleMode === 'cl' ? currentResult.triangle_cl
                  : triangleMode === 'bf' ? currentResult.triangle_bf
                  : triangleMode === 'actual' ? (currentResult.triangle_full || observed)
                  : observed;

  const lags = Object.keys(observed[0]).filter(k => k !== 'AccidentYear');

  let allVals = [];
  triSource.forEach(r => {
    lags.forEach(l => { if (r[l] !== null) allVals.push(r[l]); });
  });

  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;

  const heatClass = (v) => {
    if (v === null) return 'na';
    const pct = (v - minV) / range;
    if (pct < 0.2) return 'heat-1';
    if (pct < 0.4) return 'heat-2';
    if (pct < 0.6) return 'heat-3';
    if (pct < 0.8) return 'heat-4';
    return 'heat-5';
  };

  let html = '<table class="triangle"><thead><tr><th data-col="0">AY</th>';
  lags.forEach((l, ci) => html += `<th data-col="${ci + 1}">${l}</th>`);
  html += '</tr></thead><tbody>';

  triSource.forEach((row, ri) => {
    const obsRow = observed[ri];
    html += `<tr><td data-col="0">${row.AccidentYear}</td>`;
    lags.forEach((l, ci) => {
      const v = row[l];
      const isProjected = triangleMode !== 'observed' && triangleMode !== 'actual' && obsRow[l] === null && v !== null;
      const isActual = triangleMode === 'actual' && obsRow[l] === null && v !== null;
      const cls = [heatClass(v)];
      if (isProjected) cls.push('projected');
      if (isActual) cls.push('actual');
      html += `<td data-col="${ci + 1}" class="${cls.join(' ')}">${v === null ? '' : fmt(v)}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  document.getElementById('triangle-table').innerHTML = html;

  const table = document.querySelector('.triangle');
  if (!table) return;

  table.addEventListener('mouseover', (e) => {
    const td = e.target.closest('td');
    if (!td) return;
    const col = td.dataset.col;
    const row = td.parentElement;

    table.querySelectorAll('td, th').forEach(c => {
      c.classList.remove('highlight-cell', 'highlight-row', 'highlight-col');
    });

    row.querySelectorAll('td').forEach(c => c.classList.add('highlight-row'));
    table.querySelectorAll(`[data-col="${col}"]`).forEach(c => c.classList.add('highlight-col'));
    td.classList.remove('highlight-row', 'highlight-col');
    td.classList.add('highlight-cell');
  });

  table.addEventListener('mouseleave', () => {
    table.querySelectorAll('td, th').forEach(c => {
      c.classList.remove('highlight-cell', 'highlight-row', 'highlight-col');
    });
  });
}

export function renderFactors(currentResult) {
  const factors = currentResult.selected_factors;
  const container = document.getElementById('factors-row');
  container.innerHTML = '';

  Object.entries(factors).forEach(([period, value]) => {
    const pill = document.createElement('div');
    pill.className = 'factor-pill';
    pill.innerHTML = `<span class="period">${period}</span><span class="value">${value.toFixed(4)}</span>`;
    container.appendChild(pill);
  });

  const cdfs = currentResult.cdfs;
  const cdfsContainer = document.getElementById('cdfs-row');
  cdfsContainer.innerHTML = '';

  Object.entries(cdfs).forEach(([period, value]) => {
    const pill = document.createElement('div');
    pill.className = 'factor-pill';
    pill.innerHTML = `<span class="period">${period}-ult</span><span class="value">${value != null ? value.toFixed(4) : '—'}</span>`;
    cdfsContainer.appendChild(pill);
  });
}

function pctError(projected, actual) {
  if (!actual || actual === 0) return '';
  const err = ((projected - actual) / actual) * 100;
  const sign = err > 0 ? '+' : '';
  return `${sign}${err.toFixed(1)}%`;
}

function errorClass(projected, actual) {
  if (!actual || actual === 0) return '';
  const err = Math.abs((projected - actual) / actual) * 100;
  if (err <= 5) return 'error-low';
  if (err <= 15) return 'error-mid';
  return 'error-high';
}

export function renderCompareTable(currentResult) {
  const comp = currentResult.comparison;
  const hasActual = comp.some(r => r.actual_ultimate != null);

  let html = `<table class="compare">
    <thead><tr>
      <th>AY</th><th>Latest paid</th>`;
  if (hasActual) html += `<th>Actual ultimate</th>`;
  html += `<th>CL ultimate</th><th>BF ultimate</th>`;
  if (hasActual) html += `<th>CL error</th><th>BF error</th>`;
  else html += `<th>CL IBNR</th><th>BF IBNR</th><th>Difference</th>`;
  html += `</tr></thead><tbody>`;

  let totals = { latest: 0, cl_ult: 0, bf_ult: 0, actual_ult: 0 };

  comp.forEach(r => {
    totals.latest += r.latest_value || 0;
    totals.cl_ult += r.cl_ultimate || 0;
    totals.bf_ult += r.bf_ultimate || 0;
    totals.actual_ult += r.actual_ultimate || 0;

    html += `<tr>
      <td>${r.accident_year}</td>
      <td>${fmt(r.latest_value)}</td>`;

    if (hasActual) {
      html += `<td>${fmt(r.actual_ultimate)}</td>`;
    }

    html += `<td>${fmt(r.cl_ultimate)}</td>
      <td>${fmt(r.bf_ultimate)}</td>`;

    if (hasActual) {
      html += `<td class="${errorClass(r.cl_ultimate, r.actual_ultimate)}">${pctError(r.cl_ultimate, r.actual_ultimate)}</td>
        <td class="${errorClass(r.bf_ultimate, r.actual_ultimate)}">${pctError(r.bf_ultimate, r.actual_ultimate)}</td>`;
    } else {
      const diff = r.cl_ibnr - r.bf_ibnr;
      html += `<td>${fmt(r.cl_ibnr)}</td>
        <td>${fmt(r.bf_ibnr)}</td>
        <td>${fmt(diff)}</td>`;
    }
    html += `</tr>`;
  });

  html += `<tr class="total-row">
    <td>Total</td>
    <td>${fmt(totals.latest)}</td>`;

  if (hasActual) {
    html += `<td>${fmt(totals.actual_ult)}</td>`;
  }

  html += `<td>${fmt(totals.cl_ult)}</td>
    <td>${fmt(totals.bf_ult)}</td>`;

  if (hasActual) {
    html += `<td class="${errorClass(totals.cl_ult, totals.actual_ult)}">${pctError(totals.cl_ult, totals.actual_ult)}</td>
      <td class="${errorClass(totals.bf_ult, totals.actual_ult)}">${pctError(totals.bf_ult, totals.actual_ult)}</td>`;
  } else {
    html += `<td>${fmt(totals.cl_ult - totals.bf_ult)}</td>
      <td></td><td></td>`;
  }
  html += `</tr>`;

  html += '</tbody></table>';
  document.getElementById('compare-table').innerHTML = html;
}
