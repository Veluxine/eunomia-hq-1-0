const REQUIRED = ['Employee', 'Home District', 'Home Team', 'Postpaid', 'Prepaid', 'Transactions'];
const METRICS = ['Postpaid', 'Prepaid', 'Transactions', 'Hours Worked'];

export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') {
      if (field) throw new Error('invalid_csv');
      quoted = true;
    } else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field);
      if (row.some(value => value !== '')) rows.push(row);
      row = []; field = '';
    } else field += char;
  }
  if (quoted) throw new Error('invalid_csv');
  if (field || row.length) { row.push(field); rows.push(row); }
  if (rows.length < 2 || rows.length > 15_000) throw new Error('invalid_row_count');
  const headers = rows.shift().map(value => value.trim());
  if (new Set(headers).size !== headers.length || !REQUIRED.every(name => headers.includes(name))) throw new Error('wrong_report_columns');
  if (rows.some(values => values.length !== headers.length)) throw new Error('invalid_csv_columns');
  return { headers, rows };
}

function measure(value) {
  const raw = value.trim().replace(/,/g, '');
  if (!raw) return null;
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) throw new Error('invalid_metric');
  const number = Number(raw);
  if (!Number.isFinite(number) || Math.abs(number) > 1e9) throw new Error('invalid_metric');
  return number;
}

export function summarizeEmployeeCsv(text, district, period) {
  if (!/^\d{1,8}$/.test(district)) throw new Error('invalid_district');
  if (!period || period.length > 80 || /[<>\r\n]/.test(period)) throw new Error('invalid_period');
  const { headers, rows } = parseCsv(text);
  const column = Object.fromEntries(headers.map((name, index) => [name, index]));
  const totals = Object.fromEntries(METRICS.map(name => [name, 0]));
  const counts = Object.fromEntries(METRICS.map(name => [name, 0]));
  const teams = new Map();
  let matched = 0;
  for (const row of rows) {
    if (row[column['Home District']].trim() !== district) continue;
    matched++;
    const teamName = row[column['Home Team']].trim() || 'Unassigned';
    if (!teams.has(teamName)) teams.set(teamName, { team: teamName, rows: 0, postpaid: 0, prepaid: 0 });
    const team = teams.get(teamName);
    team.rows++;
    for (const metric of METRICS) {
      const value = measure(row[column[metric]] || '');
      if (value === null) continue;
      totals[metric] += value;
      counts[metric]++;
      if (metric === 'Postpaid') team.postpaid += value;
      if (metric === 'Prepaid') team.prepaid += value;
    }
  }
  if (!matched) throw new Error('district_not_in_file');
  return {
    source: 'Results by Employee Combined', district, period,
    importedAt: new Date().toISOString(), reportRows: matched, totalRows: rows.length,
    totals: Object.fromEntries(METRICS.map(name => [name, Math.round(totals[name] * 100) / 100])),
    filledRows: counts,
    teams: [...teams.values()].sort((a, b) => a.team.localeCompare(b.team)),
    caveats: ['Period supplied by uploader; the CSV has no date column.', 'The CSV has no Active status column.', 'Blank metric cells are omitted from sums.']
  };
}
