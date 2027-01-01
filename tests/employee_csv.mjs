import assert from 'node:assert/strict';
import { summarizeEmployeeCsv } from '../src/employee-csv.js';

const csv = 'Employee,Home District,Home Team,Postpaid,Prepaid,Transactions,Hours Worked\r\n"1, Jane",103,103A,2,3,4,8\r\n2,104,104A,900,900,900,900\r\n3,103,103A,,1,2,4\r\n';
const snapshot = summarizeEmployeeCsv(csv, '103', 'December 2026');
assert.equal(snapshot.reportRows, 2);
assert.equal(snapshot.totalRows, 3);
assert.deepEqual(snapshot.totals, { Postpaid: 2, Prepaid: 4, Transactions: 6, 'Hours Worked': 12 });
assert.equal(snapshot.filledRows.Postpaid, 1);
assert.deepEqual(snapshot.teams, [{ team: '103A', rows: 2, postpaid: 2, prepaid: 4 }]);
assert.ok(!JSON.stringify(snapshot).includes('Jane'));
assert.throws(() => summarizeEmployeeCsv(csv, '105', 'December 2026'), /district_not_in_file/);
assert.throws(() => summarizeEmployeeCsv(csv, '103', ''), /invalid_period/);
assert.throws(() => summarizeEmployeeCsv(csv.replace('2,104,104A,900,900,900,900', '2,104,104A,900,900'), '103', 'December 2026'), /invalid_csv_columns/);
console.log('employee CSV parser: ok');
