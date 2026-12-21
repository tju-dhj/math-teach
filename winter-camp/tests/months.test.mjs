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
