import { useState } from "react";
import {
  ArrowRight, Atom, ChevronRight, Download, ExternalLink, FileText, FlaskConical,
  Ruler, ZoomIn, ZoomOut
} from "lucide-react";
import { downloadImage, isBundledPoster, posterFull, posterURL, SUBJECTS } from "@/lib/winter";
import type { Course, Subject } from "@/lib/winter";
import { portrait, RESUME, type Instructor } from "@/lib/faculty";
import { Sheet, TeacherContact } from "./ui";

// Use an illustrated subject plate until a teacher provides their own portrait.
function SubjectPlate({subject}:{subject:Subject}){
  return <svg className="subject-plate" role="img" aria-label={subject+"课堂插画"} viewBox="0 0 160 190" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="80" cy="94" r="67" stroke="#fff" strokeDasharray="2 6"/>
    <path d="M114 41v12m-6-6h12M31 72v9m-4-4h8" stroke="#d58023" strokeWidth="2.8"/>
    <path d="M28 151q39-5 104-1m-87 5 47-1" strokeOpacity=".3"/>
    {subject==="物理"?<>
      <path d="M41 145 74 53l43 88" strokeDasharray="4 5" strokeOpacity=".5"/>
      <path d="M74 53v78m0-78 53 58M36 52q34-2 76 0M66 45v5m8-5v5m8-5v5" />
      <path d="M23 111 74 53M24 124q48 47 105-2m-8-1 10-1-2 11" strokeDasharray="3 4"/>
      <circle cx="74" cy="53" r="4" fill="#e79b34"/>
      <circle cx="74" cy="131" r="10" fill="#fff"/>
      <circle cx="23" cy="111" r="10" fill="#a7d1eb"/>
      <circle cx="127" cy="111" r="10" fill="#ffcc70"/>
      <path d="M122 109q2-5 6-4" stroke="white"/>
    </>:<>
      <path d="M55 73v24l-23 37q-5 9 6 10h55q10-1 5-10L75 97V73" fill="white"/>
      <rect x="50" y="66" width="30" height="7" rx="3" fill="#fff"/>
      <path d="M48 116q9-5 18 0t16-1l14 22q1 4-6 4H39q-5 0-4-4Z" fill="#86d4ca" stroke="none"/>
      <path d="m51 104 8 0m-12 7h6m-10 7h9"/>
      <path d="M108 94v41a8 8 0 0 0 16 0V94m-19 0h22" fill="#fff"/>
      <path d="M112 117h8v19a4 4 0 0 1-8 0Z" fill="#f4b754" stroke="none"/>
      <path d="M85 48l15 16 17-11"/>
      <circle cx="100" cy="64" r="9" fill="#ffc777"/>
      <circle cx="85" cy="48" r="6" fill="#fff"/>
      <circle cx="117" cy="53" r="6" fill="#fff"/>
      <circle cx="64" cy="90" r="4"/><circle cx="69" cy="109" r="3"/>
      <circle cx="76" cy="128" r="4" fill="white" stroke="none"/>
    </>}
  </svg>;
}

const symbols={"数学":Ruler,"物理":Atom,"化学":FlaskConical};
export function SubjectBar({subject,pick,courses}:{subject:Subject;pick:(value:Subject)=>void;courses:Course[]}){
  return <div className="disciplines" role="group" aria-label="选择学科">
    {SUBJECTS.map(s=>{
      const Icon=symbols[s], waiting=!courses.some(c=>c.subject===s);
      return <button key={s} aria-pressed={subject===s} onClick={()=>pick(s)}>
        <Icon size={21}/><b>{s}</b>{waiting&&<small>待公布</small>}
      </button>
    })}
  </div>
}

export function Pending({subject,contact,pick,hasTeacher}:{subject:Subject;contact:string;pick:(v:Subject)=>void;hasTeacher:boolean}){
  const Icon=symbols[subject];
  return <div className="pending" role="status">
    <Icon size={38}/><h3>{subject}课程待公布</h3>
    <p>目前还没有可报名的{subject}班级。{hasTeacher?"您可以先了解授课老师。":"授课老师、课程安排和报名时间会在这里更新。"}</p>
    <div>{hasTeacher&&<a className="ghost" href="#faculty">了解{subject}老师</a>}
      {subject!=="数学"&&<button type="button" className="primary" onClick={()=>pick("数学")}>查看数学班级<ArrowRight size={16}/></button>}</div>
    <TeacherContact contact={contact}/>
  </div>
}

function posterTitle(course:Course){
  return course.poster&&isBundledPoster(course.poster)?course.grade+course.subject:course.name;
}
export function PosterView({course,close}:{course:Course;close:()=>void}){
  const id=course.poster, title=posterTitle(course);
  if(!id)return null;
  return <ImageSheet title={title+"课程海报"} preview={posterURL(id)} file={posterFull(id)} close={close}/>
}

export function ImageSheet({title,preview,file,close,download="下载海报"}:{
  title:string;preview:string;file:string;close:()=>void;download?:string;
}){
  const [zoom,toggle]=useState(false),[fail,retry]=useState(false);
  return <Sheet title={title} wide close={close} label="手机可长按图片保存，也可打开原图后双指放大"
    footer={<div className="poster-tools">
      <button className="ghost" type="button" aria-pressed={zoom} onClick={()=>toggle(!zoom)}>
        {zoom?<ZoomOut size={17}/>:<ZoomIn size={17}/>}{zoom?"适应宽度":"放大"}</button>
      <a className="ghost" href={file} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>原图</a>
      <a className="primary" href={downloadImage(file)} download><Download size={17}/>{download}</a>
    </div>}>
    {fail?<div className="empty"><p>预览加载失败，请打开原图或重试。</p><button className="link" onClick={()=>retry(false)}>重试</button></div>:
      <div className={"poster-canvas"+(zoom?" zoomed":"")}>
        <img src={preview} alt={title} onError={()=>retry(true)}/>
      </div>}
  </Sheet>
}

function Resume({close}:{close:()=>void}){
  const [zoom,toggle]=useState(false);
  return <Sheet title="戴老师教学简历" label="工作室创始人 · 数学教师" wide close={close}
    footer={<div className="poster-tools">
      <button className="ghost" type="button" aria-pressed={zoom} onClick={()=>toggle(!zoom)}>
        {zoom?<ZoomOut size={17}/>:<ZoomIn size={17}/>}{zoom?"适应宽度":"放大"}</button>
      <a className="ghost" href={RESUME} target="_blank" rel="noopener noreferrer">打开 PDF</a>
      <a className="primary" href={RESUME+"?download=1"} download><Download size={16}/>下载 PDF</a>
    </div>}>
    <div className={"poster-canvas"+(zoom?" zoomed":"")}>
      <img src="/studio/profile.webp" width={1111} height={1570} alt="戴老师教学简历，含教育背景、教学经历、教学方法和报名二维码"/>
    </div>
  </Sheet>
}
export function Faculty({faculty,subject,pick,hasClass}:{faculty:Instructor[];subject:Subject;pick:(v:Subject)=>void;hasClass:(s:Subject)=>boolean}){
  const [chosen,choose]=useState<Subject|null>(null),[resume,show]=useState(false);
  const current=chosen??subject;
  const p=faculty.find(x=>x.subject===current),isDai=current==="数学";
  const Icon=symbols[current];
  return <section className="wrap showcase" id="faculty" key={subject}>
    <div className="showcase-title"><h2>师资介绍</h2></div>
    <div className="teachers">
      <div className="faculty-tabs" role="group" aria-label="按学科查看老师">
        {SUBJECTS.map(s=>{
          const teacher=faculty.find(x=>x.subject===s);
          const Icon=symbols[s];
          return <button key={s} aria-pressed={current===s} onClick={()=>choose(s)}>
            <Icon size={18}/>{s}<span>{teacher?.name||"待公布"}</span>
          </button>
        })}
      </div>
      {p?<article className="teacher-bio" key={current}>
        <div className={"portrait"+(portrait(p)?"":current==="物理"?" tone-4":" tone-5")}>
          {portrait(p)?<img loading="lazy" src={portrait(p)} width={520} height={728} alt={p.name+(isDai?"卡通头像":"头像")}/>:<SubjectPlate subject={current}/>}
        </div>
        <div className="profile">
          <div className="profile-name"><h3>{p.name}</h3><span>{isDai?"工作室创始人 · ":""}{p.subject}教师</span></div>
          {p.credential&&<p className="credentials">{p.credential}</p>}
          {p.bio.split(/\r?\n/).filter(Boolean).map((t,i)=><p className="profile-copy" key={i}>{t}</p>)}
          <div className="bio-actions">
            {isDai&&<>
              <button className="primary" type="button" onClick={()=>show(true)}><FileText size={18}/>查看教学简历</button>
              <a className="ghost" href={RESUME+"?download=1"} download><Download size={17}/>下载 PDF</a>
            </>}
            {hasClass(p.subject)?<a href="#classes" onClick={()=>pick(p.subject)} className="link">查看{p.subject}班级<ChevronRight size={17}/></a>:<span className="muted">{p.subject}课程待公布</span>}
          </div>
        </div>
      </article>:<div className="await-teacher" role="status">
        <Icon size={33}/><h3>{current}老师介绍待公布</h3>
        {hasClass(current)?<a className="link" href="#classes" onClick={()=>pick(current)}>查看{current}课程<ChevronRight size={16}/></a>:
          <button type="button" onClick={()=>choose("数学")} className="link">了解创始人戴老师<ChevronRight size={16}/></button>}
      </div>}
    </div>
    {resume&&<Resume close={()=>show(false)}/>}
  </section>
}
