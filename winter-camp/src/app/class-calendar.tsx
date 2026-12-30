import { useState } from "react";
import { ChevronRight, Download, Image as ImageIcon } from "lucide-react";
import { buildSchedule, matchesCamp } from "@/lib/months";
import { CAMP_CONTACT, GIFT_END, campRate, dateLabel, hours, type Course, type Studio, type Subject } from "@/lib/winter";
import { ImageSheet } from "./showcase";
import { Sheet } from "./ui";
import { Months } from "./months";

type Props={
  courses:Course[]; all:Course[]; grade:string; subject:Subject; now:number; studio:Studio;
  clearGrade:()=>void; open:(course:Course)=>void;
};

export function ClassCalendar({courses,all,grade,subject,clearGrade,open,now,studio}:Props){
  const [day,choose]=useState("");
  const [image,present]=useState<"calendar"|"flyer"|null>(null);
  const schedule=buildSchedule(courses);
  const rows=schedule.byDay.get(day);
  const share=matchesCamp(all) && studio.contact===CAMP_CONTACT && studio.mode!=="preview" && all.every(c=>campRate(c));
  const promo=share && studio.mode==="live" && now<GIFT_END;
  function showAll(){
    clearGrade();
    // Restoring course cards above the grid changes the calendar's vertical position.
    requestAnimationFrame(()=>document.getElementById("calendar")?.scrollIntoView({behavior:"instant"}));
  }
  const isCalendar=image==="calendar";
  const file=(isCalendar?"/studio/calendar-2027.png":"/studio/flyer-2027.png")+"?v=small-class-2027";
  const scope=grade==="全部"?(new Set(all.map(c=>c.grade)).size===1?all[0].grade:"全部年级"):grade;
  return <section className="wrap showcase camp-calendar" id="calendar" aria-labelledby="calendar-title">
    <div className="showcase-title calendar-heading">
      <h2 id="calendar-title">上课日历</h2>
      {share&&<div className="cal-tools">
        {promo&&<button type="button" onClick={()=>present("flyer")} aria-haspopup="dialog"><ImageIcon size={17}/>招生海报</button>}
        <button type="button" onClick={()=>present("calendar")} aria-haspopup="dialog"><Download size={17}/>保存日历图</button>
      </div>}
    </div>
    <div className="calendar-context">
      <p><b>{subject} · {scope}</b>{schedule.winter?"每班共 "+schedule.days.length+" 讲":"共 "+schedule.days.length+" 天上课"}
        {grade!=="全部"&&<button type="button" onClick={showAll}>查看全部年级</button>}</p>
      <p className="cal-help"><i aria-hidden="true"/>点圈出的日期，查看当天的班次和课程内容</p>
    </div>
    <Months schedule={schedule} open={choose}/>
    {rows&&<Sheet title={dateLabel(day,true)} label={subject+" · "+scope+" · 北京时间"} close={()=>choose("")}>
      <div className="cal-meetings">
        {rows.map(({course,lesson,number})=><button key={course.id+":"+number} type="button"
          onClick={()=>{choose("");open(course)}}>
          <span><b>{hours(course,lesson)}</b> <em>第 {number} 讲</em>
            <strong>{course.name}</strong><span>{lesson.title||"课程内容待公布"}</span>
            {lesson.note&&<small>{lesson.note}</small>}
          </span><ChevronRight size={20}/>
        </button>)}
      </div>
      <p className="cal-action-note">点班级查看课程详情和报名信息。</p>
    </Sheet>}
    {image&&(isCalendar?share:promo)&&<ImageSheet title={isCalendar?"数学上课日历 · 全部年级":"寒假数学思维冬令营招生海报"}
      preview={file} file={file} download={isCalendar?"下载日历图":"下载海报"} close={()=>present(null)}/>}
  </section>
}
