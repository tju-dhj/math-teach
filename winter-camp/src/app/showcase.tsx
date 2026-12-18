import { useState } from "react";
import {
  ArrowRight, Atom, ChevronRight, Download, ExternalLink, FileText, FlaskConical,
  Ruler, UserRound, ZoomIn, ZoomOut
} from "lucide-react";
import { isBundledPoster, posterFull, posterPreview, posterURL, SUBJECTS } from "@/lib/winter";
import type { Course, Subject } from "@/lib/winter";
import { portrait, RESUME, type Instructor } from "@/lib/faculty";
import { Sheet, TeacherContact } from "./ui";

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
const highlights:Record<string,string>={
  "grade-6":"比与比例、立体图形、方程组",
  "grade-7":"平行线、三角形与几何证明",
  "grade-8":"坐标系、函数与四边形"
};
function PosterView({course,close}:{course:Course;close:()=>void}){
  const id=course.poster!, title=posterTitle(course);
  const [zoom,toggle]=useState(false),[fail,retry]=useState(false);
  return <Sheet title={title+"课程海报"} wide close={close} label="手机可长按图片保存，也可打开原图后双指放大"
    footer={<div className="poster-tools">
      <button className="ghost" type="button" aria-pressed={zoom} onClick={()=>toggle(!zoom)}>
        {zoom?<ZoomOut size={17}/>:<ZoomIn size={17}/>}{zoom?"适应宽度":"放大"}</button>
      <a className="ghost" href={posterFull(id)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>原图</a>
      <a className="primary" href={posterFull(id)+"?download=1"} download><Download size={17}/>下载海报</a>
    </div>}>
    {fail?<div className="empty"><p>预览加载失败，请打开原图或重试。</p><button className="link" onClick={()=>retry(false)}>重试</button></div>:
      <div className={"poster-canvas"+(zoom?" zoomed":"")}>
        <img src={posterURL(id)} alt={title+"完整课程海报"} onError={()=>retry(true)}/>
      </div>}
  </Sheet>
}

export function Posters({courses}:{courses:Course[]}){
  const [view,open]=useState<Course|null>(null);
  const posters=Array.from(new Map(courses.filter(c=>c.poster).map(c=>[c.poster!,c])).values());
  return <section id="posters" className="wrap showcase">
    <div className="showcase-title"><h2>课程海报</h2><span>点击放大，长按保存</span></div>
    {!posters.length?<p className="empty">课程海报待公布</p>:<div className="gallery">
      {posters.map(c=>{
        const title=posterTitle(c), id=c.poster!, count=courses.filter(k=>k.poster===id).length;
        return <article className="poster-card" key={id}>
          <button className="poster-cover" onClick={()=>open(c)} aria-label={"放大查看"+title+"海报"}>
            <img src={posterPreview(id)} alt={title+"招生海报缩略图"} loading="lazy" decoding="async" width="480" height="889"/>
            <span><ZoomIn size={20}/></span>
          </button>
          <div className="poster-label">
            <div><h3>{title}</h3>{highlights[id]&&<p className="focus-topics">{highlights[id]}</p>}<p>{count>1?count+" 个班级 · ":""}{c.lessons.length?c.lessons.length+" 讲 · ":""}{isBundledPoster(id)?"高清 PNG":"课程安排"}</p></div>
            <div className="poster-options">
              <button type="button" className="ghost" onClick={()=>open(c)}><ZoomIn size={16}/>查看</button>
              <a className="ghost" download href={posterFull(id)+"?download=1"} aria-label={"下载"+title+"海报原图"}><Download size={16}/>下载</a>
            </div>
          </div>
        </article>
      })}
    </div>}
    {view&&<PosterView key={view.id} course={view} close={()=>open(null)}/>}
  </section>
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
        <div className="portrait">
          {portrait(p)?<img loading="lazy" src={portrait(p)} width={520} height={728} alt={p.name+(isDai?"卡通头像":"头像")}/>:<UserRound size={80}/>}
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
