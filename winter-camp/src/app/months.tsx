import { useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { dateLabel, hours, type Course } from "@/lib/winter";
import { buildSchedule, campRest, type Month } from "@/lib/months";

type Schedule = ReturnType<typeof buildSchedule>;
const week = ["一","二","三","四","五","六","日"];

function Ring() {
  return <svg viewBox="0 0 48 44" className="class-ring" aria-hidden="true">
    <path d="M35 4C23-1 4 5 3 22C2 36 14 43 27 41C40 40 47 31 45 19C44 10 35 3 24 3"/>
  </svg>
}

function MonthCard({month,schedule,open,selected}:{
  month:Month;schedule:Schedule;open:(date:string)=>void;selected?:string;
}){
  const {winter, byDay} = schedule;
  const spring = winter && month.id==="2027-02";
  const active = selected?.startsWith(month.id) ? selected : "";
  const entries = active && byDay.get(active);
  return <section className={"class-month"+(spring?" spring-month":"")} aria-label={month.label}>
    <div className="month-title">
      <h4>{month.label}</h4>
      <span>{winter?(spring?"年后":"年前")+" "+month.count+" 讲":month.count+" 天上课"}</span>
    </div>
    <div className="month-grid">
      {week.map(w=><span key={w} className="weekday" aria-label={"星期"+w}>{w}</span>)}
      {Array.from({length:month.offset},(_,i)=><span key={i} aria-hidden="true"/>)}
      {month.dates.map((date,i)=>{
        const lessons=byDay.get(date);
        const label=dateLabel(date,true);
        const rest=winter && campRest(date);
        if(!lessons)return <span className={"cal-day"+(rest?" cal-rest":"")} key={date} data-date={date}
          aria-label={label+(rest?"，休息":"，无课")}>{i+1}{rest&&<small>休</small>}</span>;
        const title=lessons.length===1||winter?"第 "+lessons[0].number+" 讲":lessons.length+" 节课";
        return <button key={date} className="cal-day cal-lesson" type="button" data-date={date}
          aria-label={label+"，上课，"+title} aria-haspopup={selected===undefined?"dialog":undefined}
          aria-pressed={selected===undefined?undefined:active===date}
          onClick={()=>open(date)}><span><Ring/>{i+1}</span></button>
      })}
    </div>
    {entries&&<div className="month-readout" aria-live="polite">
      <strong>{dateLabel(active,true)}</strong>
      {entries.map(({course,lesson,number})=><div key={number}>
        <b>{hours(course,lesson)} · 第 {number} 讲</b>
        <p>{lesson.title||"课程内容待公布"}</p>{lesson.note&&<p>{lesson.note}</p>}
      </div>)}
    </div>}
  </section>
}

export function Months({schedule,open,selected}:{schedule:Schedule;open:(date:string)=>void;selected?:string}){
  return <>
    <div className={"month-list"+(schedule.months.length===1?" one-month":"")}>
      {schedule.months.map(month=><MonthCard key={month.id} month={month} schedule={schedule} open={open} selected={selected}/>)}
    </div>
    {schedule.winter&&<p className="break-note">1 月 27 日、2 月 17 日休息。<span>{schedule.science?"1 月 30 日上完年前最后一讲，2 月 16 日复课。":"2 月 1 日至 13 日春节休课，2 月 14 日复课。"}</span></p>}
    {schedule.pending&&<p className="break-note">仅显示日期已确定的课程，其余日期待公布。</p>}
  </>
}

export function CourseCalendar({course}:{course:Course}){
  const [date,setDate]=useState("");
  const schedule=buildSchedule([course]);
  if(!schedule.days.length)return null;
  return <details className="single-schedule">
    <summary><CalendarDays size={18}/>查看上课日历<ChevronDown size={17}/></summary>
    <p className="cal-help">点圈出的日期，查看这一天的时间和内容。</p>
    <Months schedule={schedule} open={d=>setDate(d===date?"":d)} selected={date}/>
  </details>
}
