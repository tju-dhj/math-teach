"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ContactRound, Atom, FlaskConical, X, CalendarPlus, Clock3, CalendarDays, MapPin, CircleDollarSign, UsersRound, BookOpenText, Check, Copy, LoaderCircle, AlertCircle, ChevronDown, Download, Image as ImageIcon } from "lucide-react";
import { art, campRate, PER_LESSON, twoHourLessons, wechatId, courseLabel, hasWinterDates, hasScienceDates, dateLabel, dateRange, hours, irregular, downloadImage, posterFull, posterURL, priceText, publicError } from "@/lib/winter";
import type { Course, Studio } from "@/lib/winter";
import { CourseCalendar } from "./months";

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
    <img src="/studio/mark.webp" alt="" width={44} height={44}/>
    <span className="wordmark">Mr Dai</span><i aria-hidden="true"/><span className="brand-name">数理化思维培养工作室</span>
  </a>;
}
export function Artwork({course}:{course:Course}){
  const n=art(course);
  return <span className={"art art-"+n} aria-hidden="true">
    {n>3?(n===4?<Atom/>:<FlaskConical/>):<svg viewBox="0 0 100 96" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <g className="ink-drawing">
        {n===0?<g transform="rotate(-9 50 45)">
          <path d="M16 23l1 48c0 13 44 14 44 0V22" fill="currentColor" fillOpacity=".09"/>
          <ellipse cx="38.5" cy="23" rx="22.5" ry="8.5" fill="#fff" fillOpacity=".7"/>
          <path d="M17 71c0-13 43-13 44 0" strokeDasharray="4 4"/>
          <path d="M68 37L50 79c1 7 36 8 38-1z" fill="#fbd084" fillOpacity=".7"/>
          <path d="M50 78Q69 69 88 78" strokeDasharray="3 4"/>
        </g>:n===1?<g transform="rotate(8 48 42)">
          <path d="M15 80L38 37L64 79Z" fill="currentColor" fillOpacity=".1"/>
          <path d="M18 78L60 78L37 34Z" opacity=".4" strokeWidth="1"/>
          <path d="M25 74L39 48L53 74Z" fill="white" fillOpacity=".88" strokeWidth="1.1"/>
          <path d="M54 27L41 65L45 67L60 33M62 30L80 65L84 62L67 25M59 13l-1-6m5 6V6" fill="#fff"/>
          <path d="M47 44Q59 51 73 43M43 67l-2 7M82 65l3 6"/>
          <circle r="9.5" cx="61" cy="22" fill="#f7c96e"/><circle r="3" cx="61" cy="22" fill="#fff"/>
        </g>:n===2?<g transform="rotate(6 52 42)">
          <path d="M12 49h76l-5 -4m5 4l-6 4M46 87V10l-5 6m5 -6l5 6"/>
          <path d="M52 12C54 34 62 40 85 43M10 55C30 57 38 63 40 87" strokeWidth="3.2"/>
          <path d="M61 50V34H45M27 49v12h19" strokeDasharray="3 4" strokeWidth="1.5"/>
          <circle cx="61" cy="34" r="4" fill="#ffc66b"/><circle cx="27" cy="61" r="4" fill="#ffc66b"/>
        </g>:<g transform="rotate(-9 52 44)">
          <path d="M24 24L63 23L79 40L41 43Z" fill="#ffda8b" fillOpacity=".65"/>
          <path d="M24 24L41 43L42 79L25 60Z" fill="currentColor" fillOpacity=".16"/>
          <path d="M41 43L79 40L80 76L42 79Z" fill="white" fillOpacity=".65"/>
          <path d="M63 23L63 58L25 60M63 58L80 76" strokeDasharray="4 4" strokeWidth="1.5"/>
          <path d="M83 49C120 43 50 91 12 81Q1 78 20 63" strokeWidth="1.8"/>
        </g>}
      </g>
      <path d="M13 34l2-6 2 6 6 2-6 2-2 6-2-6-6-2zM82 16v10m-5-5h10" stroke="#dd9d44" strokeWidth="1.7"/>
    </svg>}
  </span>
}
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
  if(hasScienceDates(c))return <div className="camp-dates" aria-label="实际上课日期">
    <p><b>年前 7 讲</b><span>1 月 23–26 日、28–30 日</span></p>
    <p><b>年后 3 讲</b><span>2 月 16 日、18–19 日</span></p>
  </div>;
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
      <p><UsersRound/>小班制</p>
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
  const split=hasScienceDates(c)?7:hasWinterDates(c)?8:0;
  return <section className="syllabus"><h3><BookOpenText size={20}/>课程介绍</h3>
    <p className="readable">{c.intro||(c.poster?"请展开下方海报查看课程安排。":c.lessons.length?"逐讲安排见下方课表。":"课程大纲待公布。")}</p>
    {c.poster && <>
      <button type="button" className="poster-handle" aria-expanded={poster} onClick={()=>show(!poster)}><ImageIcon size={18}/>{poster?"收起":"查看"}{c.grade}{c.subject}课程海报<ChevronDown className={poster?"flipped":""} size={17}/></button>
      {poster&&<div className="poster"><a target="_blank" rel="noreferrer" href={posterFull(c.poster)}><img decoding="async" src={posterURL(c.poster)} alt={c.name+"课程介绍海报"}/><span>打开原图，长按保存</span></a><a className="ghost download-grade" href={downloadImage(posterFull(c.poster))} download><Download size={16}/>下载{c.grade}{c.subject}海报</a></div>}</>}
    {c.lessons.length>0&&<>
      <CourseCalendar course={c}/>
      <div className="program-head"><h3><CalendarDays size={20}/>课程安排</h3>
        {c.visible&&c.lessons.every(l=>l.date)&&<a className="link" download href={"/api/calendar?course="+encodeURIComponent(c.id)+"&v="+c.revision} aria-label={"下载"+c.name+"的日历文件（ICS）"}><CalendarPlus size={17}/>下载日历</a>}
      </div>
      {split>0?<>
        <h4 className="part-heading">年前 {split} 讲<span>1 月 27 日休息</span></h4>
        <LessonList course={c} until={split}/>
        <h4 className="part-heading spring">年后 {c.lessons.length-split} 讲<span>2 月 17 日休息</span></h4>
        <LessonList course={c} from={split}/>
      </>:<LessonList course={c}/>}
    </>}
  </section>
}
export function Drop({label,children,value,change}:{label:string;children:ReactNode;value:string;change:(v:string)=>void}){
  return <div className="drop"><select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{children}</select><ChevronDown size={17} aria-hidden="true"/></div>
}
