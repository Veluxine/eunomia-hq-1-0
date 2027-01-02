import assert from 'node:assert/strict';
import { summarizeEmployeeCsv } from '../src/employee-csv.js';

const csv = 'index,Employee,Job Title,Home District,Home Team,Home Store,Tenure Label,Category,Hours Worked,Postpaid,Postpaid WARP Attempts,BYOD,Upgrades,Prepaid,PrepaidWARP,Accessory Sales,Port Rate,Transactions,MPT,HPA,APS\r\n0,"1001 Jane Doe",Mobile Expert,103,103A,2543,120 + Days,Full Time,8,2,4,1,,3,2,100,50,7,4,2,1\r\n1,"1002 Other District",Mobile Expert,104,104A,2544,31 - 60 Days,Part Time,5,900,900,,,,,,,,,,\r\n2,"1003 Sam Smith",Mobile Expert,103,103A,2543,31 - 60 Days,Part Time,4,,2,,,1,1,,0,3,2,1,0\r\n';
const snapshot = summarizeEmployeeCsv(csv, '103', 'Yesterday');

assert.equal(snapshot.reportRows, 2);
assert.equal(snapshot.totalRows, 3);
assert.equal(snapshot.totals.Postpaid, 2);
assert.equal(snapshot.totals.Prepaid, 4);
assert.equal(snapshot.closeRate, 33.33);
assert.equal(snapshot.employees[0].name, 'Jane Doe');
assert.equal(snapshot.employees[0].employeeId, '1001');
assert.equal(snapshot.employees[0].closeRate, 50);
assert.equal(snapshot.employees[0].tenure, '120 + Days');
assert.match(snapshot.reportDate, /^\d{4}-\d{2}-\d{2}$/);
assert.equal(snapshot.employees[1].category, 'Part Time');
assert.deepEqual(snapshot.teams, [{ team: '103A', rows: 2, postpaid: 2, prepaid: 4, transactions: 10 }]);
assert.throws(() => summarizeEmployeeCsv(csv, '105', 'Yesterday'), /district_not_in_file/);
assert.throws(() => summarizeEmployeeCsv(csv, '103', ''), /invalid_period/);
assert.throws(() => summarizeEmployeeCsv(csv.replace('1,"1002 Other District",Mobile Expert,104,104A,2544,31 - 60 Days,Part Time,5,900,900,,,,,,,,,,', '1,1002,104,104A'), '103', 'Yesterday'), /invalid_csv_columns/);
console.log('employee CSV parser: ok');
