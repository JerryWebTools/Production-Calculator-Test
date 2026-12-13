'use strict';

const assert = require('node:assert/strict');
const {
  empty, period, hours, dateAt, clock, updateDate, range, deduction, calculate
} = require('../production-details.js');

const day = '2026-12-11';
const following = '2026-12-12';
const row = (start, finish, date = day, end = date) => ({
  start:{time:start,date,fixed:true,captured:null},
  finish:{time:finish,date:end,fixed:true,captured:null},
  comments:''
});
const withRun = (start,finish) => ({...empty(),run:[row(start,finish)]});
const result = data => calculate(data);
let count = 0;
function check(name,verify) {
  verify();
  console.log('PASS',name);
  count++;
}
function time(start,finish,automatic,net) {
  const data = withRun(start,finish);
  assert.equal(hours(result(data).auto),automatic);
  assert.equal(hours(result(data).net),net);
}

check('empty and incomplete timestamps',()=>{
  assert.equal(result(empty()).net,0);
  assert.deepEqual(range(row('9:00 AM','')), {});
});
check('clock requires AM/PM and validates hour and minute',()=>{
  assert.deepEqual(clock('12:05 am'),[0,5]);
  assert.deepEqual(clock('12:05 PM'),[12,5]);
  assert.equal(clock('8:61 AM'),null);
  assert.equal(clock('8:00'),null);
  assert.equal(result(withRun('nonsense','9:00 AM')).net,null);
});
check('normal duration and rounded hundredths',()=>{
  time('9:00 AM','9:01 AM','0.00','0.02');
});
check('manual midnight crossing stores the next date',()=>{
  const night = row('11:30 PM','1:00 AM');
  night.finish.fixed = false;
  updateDate(night,'finish',day);
  assert.equal(night.finish.date,following);
  assert.equal(night.finish.timestamp,dateAt(following,1,0));
  assert.equal(hours(result({...empty(),run:[night]}).net),'1.50');
});
check('explicit backwards dates are invalid',()=>{
  const data = {...empty(),run:[row('1:00 AM','11:30 PM',following,day)]};
  assert.equal(result(data).run[0].error,'invalidOrder');
  assert.equal(result(data).net,null);
});
check('multiple periods exclude gaps and gap breaks',()=>{
  const data = {...empty(),run:[row('7:00 AM','8:00 AM'),row('8:15 AM','9:00 AM')]};
  assert.equal(hours(result(data).runTotal),'1.75');
  assert.equal(result(data).auto,0);
});
check('multiple days add only the recorded durations',()=>{
  const data = {...empty(),run:[row('6:00 AM','8:30 AM'),row('10:00 AM','11:00 AM',following)]};
  assert.equal(hours(result(data).net),'2.75');
});
check('overlapping runs block net and never double-count time or the same break',()=>{
  const data = {...empty(),run:[row('7:45 AM','8:15 AM'),row('8:00 AM','8:30 AM')]};
  const actual = result(data);
  assert.equal(actual.overlap,true);
  assert.equal(actual.net,null);
  assert.equal(hours(actual.runTotal),'0.75');
  assert.equal(hours(actual.auto),'0.25');
});
check('overlapping prep, run, and cleandown are invalid',()=>{
  const data = {...withRun('7:00 AM','8:00 AM'),prep:row('6:00 AM','7:30 AM'),clean:row('7:45 AM','9:00 AM')};
  assert.equal(result(data).net,null);
});
check('multiple downtime events accumulate and do not reduce process time',()=>{
  const data = {...withRun('11:00 AM','2:00 PM'),down:[row('11:10 AM','11:25 AM'),row('12:00 PM','12:15 PM')]};
  assert.equal(hours(result(data).downtime),'0.50');
  assert.equal(hours(result(data).net),'2.75');
});
check('overlapping downtime is counted once',()=>{
  const data = {...withRun('9:00 AM','10:00 AM'),down:[row('9:00 AM','9:20 AM'),row('9:15 AM','9:30 AM')]};
  assert.equal(hours(result(data).downtime),'0.50');
});
check('downtime partly outside Run or crossing a gap is excluded',()=>{
  const data = {...empty(),run:[row('9:00 AM','10:00 AM'),row('12:00 PM','1:00 PM')],
    down:[row('8:55 AM','9:15 AM'),row('9:45 AM','12:15 PM')]};
  assert.deepEqual(result(data).down.map(event=>event.error),['outsideRun','outsideRun']);
  assert.equal(result(data).downtime,0);
});
check('no overlap',()=>time('9:00 AM','10:00 AM','0.00','1.00'));
check('first break only',()=>time('7:00 AM','9:00 AM','0.25','1.75'));
check('lunch only',()=>time('10:00 AM','11:00 AM','0.50','0.50'));
check('second break only and approved example',()=>time('11:00 AM','2:00 PM','0.25','2.75'));
check('two breaks',()=>time('7:00 AM','11:00 AM','0.75','3.25'));
check('partial lunch',()=>time('10:40 AM','11:30 AM','0.33','0.50'));
check('breaks during prep and cleandown',()=>{
  const data = {...withRun('11:00 AM','12:00 PM'),prep:row('10:15 AM','11:00 AM'),clean:row('12:55 PM','1:20 PM')};
  assert.equal(hours(result(data).auto),'0.75');
  assert.equal(hours(result(data).net),'1.42');
});
check('adjacent stages split one break without double deduction',()=>{
  const data = {...withRun('8:05 AM','8:15 AM'),prep:row('8:00 AM','8:05 AM')};
  assert.equal(hours(result(data).auto),'0.25');
  assert.equal(result(data).net,0);
});
check('full normal shift with 30-minute lunch',()=>time('6:00 AM','2:30 PM','1.00','7.50'));
check('manual adjustment to zero and a valid decimal',()=>{
  const data = {...withRun('11:00 AM','2:00 PM'),manual:'0'};
  assert.equal(hours(result(data).net),'3.00');
  data.manual = '0,75';
  assert.equal(hours(result(data).net),'2.25');
});
check('invalid manual values and override beyond an edited shorter run',()=>{
  for (const value of ['-0.1','','1e-3','Infinity','2']) assert.equal(deduction(value,3600000),null);
  const data = {...withRun('9:00 AM','9:30 AM'),manual:'0.75'};
  assert.equal(result(data).net,null);
});
check('restore automatic',()=>{
  const data = {...withRun('11:00 AM','2:00 PM'),manual:'0'};
  data.manual = null;
  assert.equal(hours(result(data).net),'2.75');
});
check('captured seconds contribute to exact elapsed time',()=>{
  const data = withRun('9:00 AM','9:01 AM');
  data.run[0].start.captured = dateAt(day,9,0)+59000;
  data.run[0].finish.captured = dateAt(day,9,1)+10000;
  assert.equal(result(data).net,11000);
});
check('new periods begin empty and independent',()=>{
  const a = period(), b = period();
  a.start.time = '8:00 AM';
  assert.equal(b.start.time,'');
});
console.log(`Production Details: ${count} passed`);
