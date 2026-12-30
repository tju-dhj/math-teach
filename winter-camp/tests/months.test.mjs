import assert from "node:assert/strict";
import {test} from "node:test";
import camp from "../release/calendar-test.cjs";
import months from "../release/months-test.cjs";

test("Monday first, no adjacent-month spillover, handles Sunday starts and leap years", () => {
  for(const [m,offset,n] of [["2027-01",4,31],["2027-02",0,28],["2027-08",6,31],["2028-02",1,29]]){
    const month=months.monthFor(m);
    assert.equal(month.offset,offset);
    assert.equal(month.dates.length,n);
    assert.equal(month.dates.at(-1),m+"-"+n);
    assert(month.dates.every(camp.validDate));
  }
});
test("mark exactly 13 class dates, with all grade groups and the post-holiday restart",()=>{
  const schedule=months.buildSchedule([...camp.samples].reverse());
  assert.deepEqual(schedule.days,[...[23,24,25,26,28,29,30,31].map(d=>"2027-01-"+d),...[14,15,16,18,19].map(d=>"2027-02-"+d)]);
  assert.deepEqual(schedule.months.map(m=>m.count),[8,5]);
  assert.deepEqual(schedule.months.flatMap(m=>m.dates.filter(months.campRest)),["2027-01-27","2027-02-17"]);
  assert.equal(schedule.winter,true);
  assert.equal(schedule.pending,false);
  for(const [i,date] of schedule.days.entries()){
    assert(!months.campRest(date));
    const entries=schedule.byDay.get(date);
    assert(entries.every(row=>row.number===i+1 && row.lesson.title));
    assert.deepEqual(entries.map(row=>row.course.id),["math-6","math-7","math-8a","math-8b"]);
  }
  assert.equal(schedule.byDay.get("2027-02-14")[1].lesson.title,"三角形全等的判定（第2课时）");
  assert.equal(months.matchesCamp(camp.samples),true);
  assert.equal(months.matchesCamp(camp.samples.slice(1)),false);
});
test("physics and chemistry align with the first seven and the last three maths meetings",()=>{
  const dates=[..."23 24 25 26 28 29 30".split(" ").map(n=>"2027-01-"+n),...["16","18","19"].map(n=>"2027-02-"+n)];
  assert.deepEqual(camp.scienceDates,dates);
  const science=["化学","物理"].map((subject,i)=>({
    ...camp.samples[i],id:camp.subjectLinks[subject]+"-8",name:"八年级"+subject,grade:"八年级",subject,poster:null,
    lessons:dates.map((date,j)=>({date,title:subject+(j+1)})),price:250000
  }));
  const s=months.buildSchedule(science);
  assert(s.winter && s.science);
  assert.deepEqual(s.months.map(m=>m.count),[7,3]);
  assert.deepEqual(s.byDay.get("2027-02-16").map(x=>[x.number,x.course.subject]),[[8,"化学"],[8,"物理"]]);
  assert(!months.matchesCamp(science));
  for (const c of science) {
    assert.equal(camp.subjectFromLink(camp.subjectLinks[c.subject]),c.subject);
    assert(camp.campRate(c));
    assert(!camp.campRate(c,325000));
    assert(!camp.campRate({...c,start:"08:15"}));
    assert(!camp.hasWinterDates(c));
    assert(!camp.offersGift(c.subject));
    const changed=structuredClone(c);
    changed.lessons[6].date="2027-01-31";
    assert(!months.buildSchedule([changed]).winter);
  }
  assert.equal(camp.subjectFromLink("invalid"),"数学");
  assert.equal(camp.subjectFromLink(null),"数学");
  assert(!months.buildSchedule([...science,...camp.samples]).winter);
});
test("edits do not leave misleading break labels, duplicate dates, or stale printed times",()=>{
  const modified=structuredClone(camp.samples);
  modified[3].lessons[0].start="07:05";
  assert(!months.matchesCamp(modified));
  modified[2].lessons[4].date="2027-01-27";
  modified[2].lessons[6].date="";
  const changed=months.buildSchedule(modified);
  assert.equal(changed.winter,false);
  assert.equal(changed.pending,true);
  assert.equal(changed.days.length,14);
  assert.equal(changed.byDay.get("2027-01-23")[0].course.id,"math-8b");
  assert.equal(changed.byDay.get("2027-01-27").length,1);
  assert(!changed.byDay.has(""));
  const one=months.buildSchedule([{...modified[1],lessons:[
    {date:"",title:"待公布"},{date:"2028-03-02",title:"下午",start:"15:30"},
    {date:"2028-03-02",title:"上午",start:"08:10"},{date:"2028-02-29",title:"另一讲"}
  ]}]);
  assert.deepEqual(one.days,["2028-02-29","2028-03-02"]);
  assert.deepEqual(one.byDay.get("2028-03-02").map(x=>x.number),[3,2]);
  assert(!months.buildSchedule([]).winter);
  assert.deepEqual(months.buildSchedule([camp.emptyCourse]).months,[]);
});
test("shared grade posters are current for both classes and never replace teacher uploads",()=>{
  const courses=structuredClone(camp.samples);
  const shown=i=>months.withCurrentPoster(courses[i],courses,camp.CAMP_CONTACT).poster;
  assert.deepEqual(courses.map((_,i)=>shown(i)),["grade-6","grade-7","grade-8","grade-8"]);
  courses[3].lessons[1].date="2027-01-27";
  assert.equal(shown(2),null);
  assert.equal(shown(3),null);
  assert.equal(courses[2].poster,"grade-8");
  assert.equal(shown(1),"grade-7");
  courses[1].lessons[8].title="新的内容";
  assert.equal(shown(1),null);
  courses[3].poster="custom";
  assert.equal(shown(3),"custom");
  assert.equal(months.withCurrentPoster(courses[0],courses,"changed").poster,null);
});
