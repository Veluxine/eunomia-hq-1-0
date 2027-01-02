const REQUIRED = ['Employee', 'Home District', 'Home Team', 'Postpaid', 'Prepaid', 'Transactions'];
const NUMERIC_COLUMNS = [
  'Hours Worked', 'Postpaid', 'Postpaid WARP Attempts', 'BYOD', 'Upgrades',
  'Prepaid', 'PrepaidWARP', 'Accessory Sales', 'LTEWatches', 'ActivatedWatches',
  'ActWatch%', 'Postpaid Accessory Attach', 'Port Rate', 'Upgrade Rate',
  'AutoPay Rate', 'Device Protection', 'Transactions', 'MPT', 'HPA', 'APS'
];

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
  const raw = String(value ?? '').trim().replace(/,/g, '');
  if (!raw) return null;
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) throw new Error('invalid_metric');
  const number = Number(raw);
  if (!Number.isFinite(number) || Math.abs(number) > 1e9) throw new Error('invalid_metric');
  return number;
}

function cell(row, column, name) {
  return column[name] === undefined ? '' : row[column[name]];
}

function rounded(value) {
  return Math.round(value * 100) / 100;
}

function yesterdayInNewYork(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const date = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) - 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function summarizeEmployeeCsv(text, district, period) {
  if (!/^\d{1,8}$/.test(district)) throw new Error('invalid_district');
  if (!period || period.length > 80 || /[<>\r\n]/.test(period)) throw new Error('invalid_period');
  const { headers, rows } = parseCsv(text);
  const column = Object.fromEntries(headers.map((name, index) => [name, index]));
  const metrics = NUMERIC_COLUMNS.filter(name => column[name] !== undefined);
  const totals = Object.fromEntries(metrics.map(name => [name, 0]));
  const filledRows = Object.fromEntries(metrics.map(name => [name, 0]));
  const teams = new Map();
  const employees = [];

  for (const row of rows) {
    if (row[column['Home District']].trim() !== district) continue;
    const hoursWorked = column['Hours Worked'] === undefined ? null : measure(cell(row, column, 'Hours Worked'));
    const transactionCount = measure(cell(row, column, 'Transactions'));
    if (hoursWorked === 0 && transactionCount === 0) continue;
    const employeeValue = cell(row, column, 'Employee').trim();
    const match = employeeValue.match(/^(\d{3,10})\s+(.+)$/);
    const employee = {
      employeeId: match?.[1] || '',
      name: (match?.[2] || employeeValue).trim(),
      jobTitle: cell(row, column, 'Job Title').trim(),
      district,
      team: cell(row, column, 'Home Team').trim() || 'Unassigned',
      store: cell(row, column, 'Home Store').trim(),
      tenure: cell(row, column, 'Tenure Label').trim().replace(/\u00a0/g, ''),
      category: cell(row, column, 'Category').trim(),
      metrics: {}
    };
    for (const metric of metrics) {
      const value = measure(cell(row, column, metric));
      employee.metrics[metric] = value;
      if (value !== null) {
        totals[metric] += value;
        filledRows[metric]++;
      }
    }
    const attempts = employee.metrics['Postpaid WARP Attempts'];
    const postpaid = employee.metrics.Postpaid;
    employee.closeRate = attempts > 0 && postpaid !== null ? rounded(postpaid / attempts * 100) : null;
    employee.metrics.closeRate = employee.closeRate;
    employees.push(employee);

    if (!teams.has(employee.team)) teams.set(employee.team, { team: employee.team, rows: 0, postpaid: 0, prepaid: 0, transactions: 0 });
    const team = teams.get(employee.team);
    team.rows++;
    team.postpaid += employee.metrics.Postpaid || 0;
    team.prepaid += employee.metrics.Prepaid || 0;
    team.transactions += employee.metrics.Transactions || 0;
  }

  if (!employees.length) throw new Error('district_not_in_file');
  const totalsRounded = Object.fromEntries(metrics.map(name => [name, rounded(totals[name])]));
  const attemptsTotal = totals['Postpaid WARP Attempts'] || 0;
  const closeRate = attemptsTotal > 0 ? rounded((totals.Postpaid || 0) / attemptsTotal * 100) : null;
  employees.sort((a, b) => (b.metrics.Postpaid || 0) - (a.metrics.Postpaid || 0) || (b.metrics.Transactions || 0) - (a.metrics.Transactions || 0) || a.name.localeCompare(b.name));

  const importedAt = new Date();
  return {
    source: 'Results by Employee Combined', district, period,
    importedAt: importedAt.toISOString(),
    ...(period.trim().toLowerCase() === 'yesterday' ? { reportDate: yesterdayInNewYork(importedAt) } : {}),
    reportRows: employees.length, totalRows: rows.length,
    totals: totalsRounded,
    filledRows,
    closeRate,
    employees,
    teams: [...teams.values()].map(team => ({ ...team, postpaid: rounded(team.postpaid), prepaid: rounded(team.prepaid), transactions: rounded(team.transactions) })).sort((a, b) => a.team.localeCompare(b.team)),
    caveats: ['Period comes from the Domo report email; the CSV has no date column.', 'Only rows for the configured Home District are stored.']
  };
}
