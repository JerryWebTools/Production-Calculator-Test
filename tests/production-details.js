'use strict';

const assert = require('node:assert/strict');
const {
  empty, period, hours, dateAt, clock, stamp, range, deduction, calculate, resolveTime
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
  const end = resolveTime('1:00 AM',{today:day,anchor:dateAt(day,23,30)});
  const night = row('11:30 PM',end.time,day,end.date);
  assert.equal(night.finish.date,following);
  assert.equal(stamp(night.finish),dateAt(following,1,0));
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
check('all approved numeric time examples',()=>{
  const values = {
    6:'6:00 AM',630:'6:30 AM',9:'9:00 AM',1030:'10:30 AM',11:'11:00 AM',
    1135:'11:35 AM',12:'12:00 PM',205:'2:05 PM',230:'2:30 PM',
    1430:'2:30 PM',2300:'11:00 PM'
  };
  for (const [input,time] of Object.entries(values)) {
    assert.deepEqual(resolveTime(input,{today:day}),{time,date:day});
  }
});
check('explicit 24-hour and pasted AM/PM identify exceptional hours',()=>{
  assert.equal(resolveTime('0430',{today:day}).time,'4:30 AM');
  assert.equal(resolveTime('4:30 p.m.',{today:day}).time,'4:30 PM');
  assert.equal(resolveTime('2205',{today:day}).time,'10:05 PM');
  assert.equal(resolveTime('0000',{today:day}).time,'12:00 AM');
});
check('invalid minute, hour, and arbitrary input rejected',()=>{
  for (const value of ['1260','2400','0060','1:60 PM','1e3','-04','abc']) {
    assert.equal(resolveTime(value,{today:day}).error,'invalidTime');
  }
});
check('ambiguous time and ambiguous additional run remain unresolved',()=>{
  assert.equal(resolveTime('5',{today:day}).error,'ambiguousTime');
  assert.equal(resolveTime('7',{today:day,anchor:dateAt(day,14,30),additionalRun:true}).error,'ambiguousTime');
  assert.equal(resolveTime('0700',{today:day,anchor:dateAt(day,14,30)}).error,'ambiguousDate');
});
check('context determines an overnight transition and same-day afternoon',()=>{
  assert.deepEqual(resolveTime('130',{today:day,anchor:dateAt(day,23,30)}),{time:'1:30 AM',date:following});
  assert.deepEqual(resolveTime('205',{today:following,anchor:dateAt(day,11,0)}),{time:'2:05 PM',date:day});
});
check('manual dates override inference',()=>{
  assert.deepEqual(resolveTime('0700',{today:day,fixedDay:following,anchor:dateAt(day,14,0)}),
    {time:'7:00 AM',date:following});
});
check('downtime uses uniquely matching production date and AM/PM',()=>{
  const runIntervals = [[dateAt(day,19),dateAt(day,21)],[dateAt(following,11),dateAt(following,13)]];
  assert.deepEqual(resolveTime('730',{today:following,downtime:true,runIntervals}),
    {time:'7:30 PM',date:day});
});
check('downtime asks for explicit date when two production days fit',()=>{
  const runIntervals = [day,following].map(date=>[dateAt(date,6),dateAt(date,9)]);
  assert.equal(resolveTime('730',{today:following,downtime:true,runIntervals}).error,'ambiguousDate');
  assert.deepEqual(resolveTime('730',{today:following,fixedDay:day,downtime:true,runIntervals}),
    {time:'7:30 AM',date:day});
});
console.log(`Production Details: ${count} passed`);
