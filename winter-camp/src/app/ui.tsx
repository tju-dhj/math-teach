"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ContactRound, X, CalendarPlus, Clock3, CalendarDays, MapPin, CircleDollarSign, UsersRound, BookOpenText, Check, Copy, LoaderCircle, AlertCircle, ChevronDown, Image as ImageIcon } from "lucide-react";
import { art, campRate, PER_LESSON, twoHourLessons, wechatId, courseLabel, hasWinterDates, dateLabel, dateRange, hours, irregular, MAX_SEATS, posterURL, priceText, publicError } from "@/lib/winter";
import type { Course, Studio } from "@/lib/winter";

export async function api<T>(obj?:unknown,poster?:File):Promise<T> {
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),poster?60000:16000);
  try{
    const request:RequestInit={cache:"no-store",signal:controller.signal};
    if(obj){
      request.method="POST";
      if(poster){
        const form=new FormData();form.append("payload",JSON.stringify(obj));form.append("poster",poster);
        request.body=form;
      }else{
        request.headers={"Content-Type":"application/json"};request.body=JSON.stringify(obj);
      }
    }
    const r=await fetch("/api/winter",request);
    if(!r.headers.get("content-type")?.includes("application/json"))throw new Error("暂时无法获取数据，请刷新页面后重试。");
    const value=await r.json();
    if(!r.ok)throw new Error((value as {error?:string})?.error||"操作未完成，请重试。");
    return value as T;
  }catch(e){
    if(e instanceof TypeError || (e instanceof Error && e.name==="AbortError"))throw new Error("网络连接不稳定，请稍后重试或查询报名记录。");
    throw new Error(publicError(e));
  }finally{clearTimeout(timer)}
}
export function Brand() {
  return <a className="brand" href="/" aria-label="Mr Dai 数理化思维培养工作室首页">
    <img src="/favicon.svg" alt="" width={44} height={44}/>
    <span className="wordmark">Mr Dai</span><i aria-hidden="true"/><span className="brand-name">数理化思维培养工作室</span>
  </a>;
}
export function Artwork({course}:{course:Course}){return <span className={"art art-"+art(course)} aria-hidden="true"/>}
export function Busy({busy,text,children}:{busy:boolean;text?:string;children:ReactNode}) {
  return busy?<><LoaderCircle size={18} className="spin"/>{text||"处理中…"}</>:children;
}
export function Notice({children}:{children?:ReactNode}) {
  return children?<p role="alert" className="notice"><AlertCircle size={18}/>{children}</p>:null;
}
export function Sheet({title,close,children,footer,wide=false,busy=false,label=""}:{title:string;close:()=>void;children:ReactNode;footer?:ReactNode;wide?:boolean;busy?:boolean;label?:string}) {
  const ref=useRef<HTMLDialogElement>(null);
  const heading=useId();
  useEffect(()=>{
    const el=ref.current; if(!el)return;
    const old=document.body.style.overflow;
    document.body.style.overflow="hidden";el.showModal();
    el.querySelector<HTMLElement>(".dialog-close")?.focus({preventScroll:true});
    return ()=>{el.close();document.body.style.overflow=old;};
  },[]);
  useEffect(()=>{const body=ref.current?.querySelector(".dialog-body"); if(body)body.scrollTop=0;},[title]);
  return <dialog ref={ref} className={"sheet"+(wide?" wide":"")} aria-labelledby={heading}
    onCancel={e=>{e.preventDefault();if(!busy)close()}}
    onClick={e=>{if(e.target===e.currentTarget&&!busy){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)close();}}}>
    <div className="dialog-top"><div><h2 id={heading}>{title}</h2>{label&&<p>{label}</p>}</div>
    <button type="button" className="circle dialog-close" aria-label="关闭" onClick={close} disabled={busy}><X size={21}/></button></div>
    <div className="dialog-body">{children}</div>{footer&&<div className="dialog-actions">{footer}</div>}
  </dialog>;
}
export function CopyText({value,label="复制"}:{value:string;label?:string}){
  const [result,set]=useState("");
  return <button type="button" className="link inline-copy" onClick={async()=>{
    try{await navigator.clipboard.writeText(value);set("已复制");}catch{set("请长按复制");}setTimeout(()=>set(""),2200)
  }}>{result==="已复制"?<Check size={15}/>:<Copy size={15}/>}{result||label}</button>
}
export function TeacherContact({contact}:{contact:string}){
  if(!contact)return null;
  const wx=wechatId(contact);
  return <div className="teacher-contact">
    <span><ContactRound size={17}/>戴老师{wx?"微信":""}</span>
    <strong>{wx||contact}</strong>
    <CopyText value={wx||contact} label={wx?"复制微信号":"复制"}/>
  </div>
}
export function FeeInfo({studio,course,fee=course?.price,summary=true}:{studio:Studio;course?:Course;fee?:number|null;summary?:boolean}){
  if(studio.mode==="preview")return null;
  const showRate=course&&campRate(course,fee);
  if(!showRate&&!studio.payment&&!studio.contact)return null;
  return <aside className="fee-info">
    {showRate&&<div className="fee-rate"><b>{PER_LESSON/100} 元 / 次</b><span>每次 2 小时</span>
      {summary&&<span>共 {course.lessons.length} 次，合计 {priceText(fee??null)}</span>}</div>}
    {studio.payment&&<p>{studio.payment.split(/\r?\n/).map((s,i)=><span key={i}>{s}</span>)}</p>}
    <TeacherContact contact={studio.contact}/>
  </aside>
}
export function CourseStrip({course:c}:{course:Course}) {
  const {title,level}=courseLabel(c.name);
  return <div className={"strip tone-"+art(c)}><div><strong>{title}{level&&<em> · {level}</em>}</strong>
    <span><Clock3 size={17}/>{hours(c)}{irregular(c)?"（常规）":""}</span></div><Artwork course={c}/></div>
}
export function CampSummary({course:c}:{course:Course}) {
  if(!hasWinterDates(c))return null;
  return <div className="camp-dates" aria-label="实际上课日期">
    <p><b>年前 8 讲</b><span>1 月 23–26 日、28–31 日</span></p>
    <p><b>年后 5 讲</b><span>2 月 14–16 日、18–19 日</span></p>
  </div>
}
export function Facts({course:c,fee=c.price}:{course:Course;fee?:number|null}) {
  const regularTwo=twoHourLessons(c);
  return <>
    <div className="facts">
      <p><CalendarDays/>{dateRange(c)}{c.lessons.length>0 && <strong>共 {c.lessons.length} 讲{regularTwo?" · 每讲 2 小时":""}</strong>}</p>
      <p><MapPin/>{c.location||"上课地点待公布"}</p>
      <p><CircleDollarSign/>{campRate(c,fee)?"全程 ":""}{priceText(fee)}{fee!==null&&fee>0?" / 人":""}</p>
      <p><UsersRound/>每班限 {MAX_SEATS} 人</p>
    </div>
    <CampSummary course={c}/>
  </>;
}
function LessonList({course:c,from=0,until=c.lessons.length}:{course:Course;from?:number;until?:number}){
  return <ol className="lessons" start={from+1}>{c.lessons.slice(from,until).map((l,k)=>{
    const i=k+from;
    return <li key={i}><span className="lesson-no">第 {i+1} 讲</span><div>
      <b>{l.title||"课程内容待公布"}</b>{l.note&&<p>{l.note}</p>}
      {(l.date||l.start||l.end)&&<p className="lesson-clock">{l.date?dateLabel(l.date,true):"日期待公布"}　{hours(c,l)}</p>}
    </div></li>
  })}</ol>;
}
export function Syllabus({course:c}:{course:Course}) {
  const [poster,show]=useState(false);
  return <section className="syllabus"><h3><BookOpenText size={20}/>课程介绍</h3>
    <p className="readable">{c.intro||(c.poster?"请展开下方海报查看课程安排。":c.lessons.length?"逐讲安排见下方课表。":"课程大纲待公布。")}</p>
    {c.poster && <>
      <button type="button" className="poster-handle" aria-expanded={poster} onClick={()=>show(!poster)}><ImageIcon size={18}/>{poster?"收起":"查看"}{c.grade}课程海报<ChevronDown className={poster?"flipped":""} size={17}/></button>
      {poster&&<div className="poster"><a target="_blank" rel="noreferrer" href={posterURL(c.poster)}><img decoding="async" src={posterURL(c.poster)} alt={c.name+"课程介绍海报"}/><span>点开原图放大查看</span></a></div>}</>}
    {c.lessons.length>0&&<>
      <div className="program-head"><h3><CalendarDays size={20}/>课程安排</h3>
        {c.visible&&c.lessons.every(l=>l.date)&&<a className="link" download href={"/api/calendar?course="+encodeURIComponent(c.id)+"&v="+c.revision} aria-label={"下载"+c.name+"的日历文件（ICS）"}><CalendarPlus size={17}/>下载日历</a>}
      </div>
      {hasWinterDates(c)?<>
        <h4 className="part-heading">年前 8 讲<span>1 月 27 日休息</span></h4>
        <LessonList course={c} until={8}/>
        <h4 className="part-heading spring">年后 5 讲<span>2 月 17 日休息</span></h4>
        <LessonList course={c} from={8}/>
      </>:<LessonList course={c}/>}
    </>}
  </section>
}
export function Drop({label,children,value,change}:{label:string;children:ReactNode;value:string;change:(v:string)=>void}){
  return <div className="drop"><select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{children}</select><ChevronDown size={17} aria-hidden="true"/></div>
}
