"use client";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { CalendarPlus, Plus, CalendarDays, ChevronDown, X, Info, FileImage, ListPlus } from "lucide-react";
import { dateLabel, MAX_POSTER_BYTES, MAX_SEATS, posterURL, SUBJECTS, validDate } from "@/lib/winter";
import type { Course, Lesson, Studio, Subject } from "@/lib/winter";
import { Busy, Drop, Notice, Sheet } from "../ui";

export type Send=(data:Record<string,unknown>,msg:string,file?:File)=>Promise<boolean>;
type Props={course:Course;studio:Studio;close:()=>void;send:Send;busy:boolean;serverError:string};
function dates(first:string,total:number,rest:number) {
  const at=new Date(first+"T00:00:00Z");
  const res:string[]=[];
  for(let i=0;i<total;i++){
    if(i&&rest&&i%rest===0)at.setUTCDate(at.getUTCDate()+1);
    res.push(at.toISOString().slice(0,10));
    at.setUTCDate(at.getUTCDate()+1);
  }
  return res;
}
export default function EditCourse({course,studio,close,send,busy,serverError}:Props){
  const [row,set]=useState(course), [fee,charge]=useState(course.price===null?"":String(course.price/100));
  const [file,attach]=useState<File>(), [thumb,see]=useState(""), [outline,typeOutline]=useState("");
  useEffect(()=>{
    if(!file){see("");return}
    const temp=URL.createObjectURL(file);see(temp);
    return ()=>URL.revokeObjectURL(temp);
  },[file]);
  const image=thumb || (row.poster ? posterURL(row.poster):"");
  const [error,warn]=useState(""),[remove,askRemove]=useState(false),[check,askCheck]=useState(false);
  const [from,startFrom]=useState(""),[amount,setAmount]=useState(8),[rest,setRest]=useState(4),[begin,setBegin]=useState(1);
  function update(part:Partial<Course>){set(prev=>({...prev,...part}));warn("");askCheck(false)}
  function patch(i:number,part:Partial<Lesson>){update({lessons:row.lessons.map((l,n)=>n===i?{...l,...part}:l)})}
  function batch(){
    if(!validDate(from) || !Number.isInteger(amount)||amount<1||amount>64||!Number.isInteger(begin)||begin<1||begin>row.lessons.length+1||begin+amount>65) return warn("请填写首日和有效的课次范围，最多 64 讲。");
    const group=dates(from,amount,rest),items=[...row.lessons];
    group.forEach((date,k)=>{const i=begin-1+k;items[i]={...(items[i]||{title:""}),date}});
    update({lessons:items});
    if(items.length<64)setBegin(Math.min(begin+amount,items.length+1));
    setAmount(5);startFrom("");setRest(0);
  }
  function applyOutline(){
    const lines=outline.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
    if(!lines.length||lines.length>64||lines.some(l=>l.length>80))return warn("每行填写一讲，最多 64 讲，每讲主题最多 80 字。");
    const items=row.lessons.slice();
    for(let i=0;i<lines.length;i++){
      const match=lines[i].match(/^(20\d{2}-\d{2}-\d{2})[\t ]+(.+)$/);
      if(match&&!validDate(match[1]))return warn("第 "+(i+1)+" 行日期无效。");
      const title=(match?match[2]:lines[i]).replace(/^第\s*\d+\s*[讲课][ ·：:、.]*\s*/,"").trim();
      if(!title)return warn("第 "+(i+1)+" 行缺少主题。");
      items[i]={...items[i],title,date:match?match[1]:items[i]?.date||"",note:items[i]?.title===title?items[i]?.note:""};
    }
    update({lessons:items});typeOutline("");
  }
  function chooseFile(f?:File){
    if(!f)return;
    if(!["image/png","image/jpeg","image/webp"].includes(f.type)||!f.size||f.size>MAX_POSTER_BYTES)
      return warn("请选择 8 MB 以内的 PNG、JPG 或 WebP 图片。");
    attach(f);askCheck(false);warn("");
  }
  async function save(e:FormEvent){
    e.preventDefault();warn("");
    if(!row.name.trim()||!row.grade.trim()) return warn("请填写班级名称和年级。");
    if(!row.start||!row.end||row.start>=row.end)return warn("请检查日常上课时段。");
    if(fee!==""&&(!/^\d{1,7}(\.\d{1,2})?$/.test(fee)||Number(fee)>1000000))return warn("请填写有效学费，最多两位小数。");
    if(row.lessons.some(l=>!l.date&&!l.title.trim()))return warn("每一讲请至少填写一个日期或主题，空行可直接移除。");
    if(!check&&studio.mode==="live"&&(course.visible||row.visible)){askCheck(true);return}
    const price=fee!==""?Math.round(Number(fee)*100):null;
    if(await send({action:"course",course:{...row,price}},"班级已保存",file))close();
  }
  const unfilled=row.lessons.filter(l=>!l.date).length;
  if(remove)return <Sheet title="移除班级" close={close} busy={busy} footer={<>
    <button className="ghost" disabled={busy} onClick={()=>askRemove(false)}>返回</button>
    <button className="primary danger-bg" disabled={busy} onClick={async()=>{if(await send({action:"remove",id:row.id,revision:row.revision},"已移除班级"))close()}}>确认移除</button>
    </>}>
    <p>移除“{row.name}”后，家长将无法再看到此班。已有报名记录的班级只能隐藏。</p><Notice>{serverError}</Notice>
  </Sheet>
  return <Sheet title={course.name||"新增班级"} label="每班限 12 人 · 所有时间均为北京时间" wide busy={busy} close={close}
    footer={<div className="edit-foot">
      {(error||serverError)&&<Notice>{error||serverError}</Notice>}
      {check&&<p className="rehearsal"><Info size={17}/>将立即更新家长端。{course.taken?"请另行通知已报名家庭，原报名学费会保留。":"请核对时段和费用。"}</p>}
      <div>{course.revision>0&&!course.taken&&<button type="button" className="link danger" onClick={()=>askRemove(true)} disabled={busy}>移除班级</button>}
        <button type="button" className="ghost" onClick={close} disabled={busy}>取消</button>
        <button className="primary" form="edit-form" type="submit" disabled={busy}><Busy busy={busy}>{check?"确认更新":"保存班级"}</Busy></button></div></div>}>
    <form id="edit-form" className="admin-form" onSubmit={save}>
      <div className="form-grid">
        <label className="span-all">班级名称<input required maxLength={42} value={row.name} onChange={e=>update({name:e.target.value})} placeholder="如 八年级数学 1 班"/></label>
        <label>年级<input required maxLength={16} list="grade-options" placeholder="如 八年级" value={row.grade} onChange={e=>update({grade:e.target.value})}/></label>
        <datalist id="grade-options">{["五年级","六年级","七年级","八年级","九年级","高一","高二","高三"].map(g=><option key={g}>{g}</option>)}</datalist>
        <label>科目<Drop label="科目" value={row.subject} change={s=>update({subject:s as Subject})}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</Drop></label>
        <label>开始时间<input type="time" required value={row.start} onChange={e=>update({start:e.target.value})}/></label>
        <label>结束时间<input type="time" required value={row.end} onChange={e=>update({end:e.target.value})}/></label>
        <label>总学费（元 / 人）<input type="text" inputMode="decimal" placeholder="留空为待公布" value={fee} onChange={e=>{charge(e.target.value);askCheck(false)}}/></label>
        <label>班级人数上限<input disabled value={MAX_SEATS+" 人"} readOnly/></label>
        <label className="span-all">上课地点<input placeholder="教室地址或线上方式，留空为待公布" maxLength={180} value={row.location} onChange={e=>update({location:e.target.value})}/></label>
        <label className="span-all">课程介绍<textarea rows={4} placeholder="学习目标、年前年后安排、推荐练习等" maxLength={1600} value={row.intro} onChange={e=>update({intro:e.target.value})}/></label>
      </div>
      <div className="editor-section"><h3><FileImage size={19}/>课程海报</h3><span>可选</span></div>
      <div className="image-field">
        {image&&<a href={image} target="_blank" rel="noreferrer"><img src={image} alt="海报预览"/></a>}
        <div><div className="image-actions">
          <label className="image-picker"><input type="file" aria-label="选择课程海报" accept="image/png,image/jpeg,image/webp" onChange={e=>{chooseFile(e.target.files?.[0]);e.target.value=""}}/><span>{image?"更换海报":"选择图片"}</span></label>
          {image&&<button type="button" className="link danger" onClick={()=>{attach(undefined);update({poster:null})}}>移除海报</button>}
        </div><p>{file?file.name+" · 保存后上传":"PNG、JPG 或 WebP，不超过 8 MB。请使用适合公开展示的海报。"}</p></div>
      </div>
      <div className="editor-section"><h3><CalendarDays size={19}/>逐讲安排</h3><span>共 {row.lessons.length} 讲{unfilled>0?" · "+unfilled+" 讲待定日期":""}</span></div>
      <details className="batch">
        <summary><CalendarPlus size={18}/>批量排日期<ChevronDown size={18}/></summary>
        <p className="muted">按顺序填入指定课次，不改已有主题。可分两次排年前与年后的课。</p>
        <div className="form-grid">
          <label>从第几讲开始<input type="number" min={1} max={64} value={begin||""} onChange={e=>setBegin(Number(e.target.value))}/></label>
          <label>首日<input type="date" value={from} onChange={e=>startFrom(e.target.value)}/></label>
          <label>安排节数<input type="number" min={1} max={64} value={amount||""} onChange={e=>setAmount(Number(e.target.value))}/></label>
          <label>排课节奏<Drop value={String(rest)} label="排课节奏" change={v=>setRest(Number(v))}><option value="0">连续上课</option><option value="4">上 4 天休 1 天</option><option value="5">上 5 天休 1 天</option></Drop></label>
        </div>
        <button type="button" className="ghost" onClick={batch}>填入日期</button>
      </details>
      <details className="batch outline-box">
        <summary><ListPlus size={18}/>批量填写课纲<ChevronDown size={18}/></summary>
        <p className="muted">从第 1 讲起依次更新主题，一行一讲。可在每行开头写日期，留空沿用原日期。更换主题会清空该讲旧说明。</p>
        <textarea rows={5} aria-label="批量课纲" placeholder={"相交线与平行线\n平行线的判定定理"} value={outline} onChange={e=>typeOutline(e.target.value)}/>
        <button type="button" className="ghost" onClick={applyOutline}>填入课纲</button>
      </details>
      <ol className="editor-lessons">{row.lessons.map((l,i)=><li key={i}>
        <div className="lesson-top"><b>第 {i+1} 讲</b>{l.date&&validDate(l.date)&&<span>{dateLabel(l.date,true)}</span>}
          <button type="button" className="circle" onClick={()=>update({lessons:row.lessons.filter((_,n)=>n!==i)})} aria-label={"移除第"+(i+1)+"讲"}><X size={16}/></button></div>
        <div className="lesson-edit"><input type="date" aria-label={"第"+(i+1)+"讲日期"} value={l.date} onChange={e=>patch(i,{date:e.target.value})}/>
          <input placeholder="本讲主题" aria-label={"第"+(i+1)+"讲主题"} maxLength={80} value={l.title} onChange={e=>patch(i,{title:e.target.value})}/></div>
        <details><summary>补充说明与单次时段<ChevronDown size={15}/></summary>
          <input aria-label={"第"+(i+1)+"讲说明"} maxLength={160} placeholder="补充说明" value={l.note||""} onChange={e=>patch(i,{note:e.target.value})}/>
          <div className="form-grid"><label>本讲开始<input type="time" value={l.start||row.start} onChange={e=>patch(i,{start:e.target.value||undefined})}/></label>
          <label>本讲结束<input type="time" value={l.end||row.end} onChange={e=>patch(i,{end:e.target.value||undefined})}/></label></div>
          {(l.start||l.end)&&<button type="button" className="link" onClick={()=>patch(i,{start:undefined,end:undefined})}>恢复常规时段</button>}
        </details>
      </li>)}</ol>
      <button className="ghost full-button" type="button" disabled={row.lessons.length>=64} onClick={()=>update({lessons:[...row.lessons,{date:"",title:""}]})}><Plus size={18}/>添加一讲</button>
      <label className="check show-course"><input type="checkbox" checked={row.visible} onChange={e=>update({visible:e.target.checked})}/>
        <span><b>展示这个班级</b><br/>{studio.mode==="preview"?"正式开放或暂停报名后显示。体验页仍使用示例课表。":"保存后同步给家长，取消勾选可隐藏班级。"}</span></label>
    </form>
  </Sheet>
}
