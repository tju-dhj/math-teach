"use client";
import { useEffect, useState } from "react";
import { CalendarRange, Check, ClipboardList, CopyPlus, Download, Eye, EyeOff, Gift, Info, Pencil, Plus, RefreshCw, Settings2, UsersRound, WalletCards } from "lucide-react";
import type { Booking, Course, Dashboard, Mode, Studio } from "@/lib/winter";
import { art, cnInput, dateRange, eligible, offersGift, emptyCourse, formatCode, hours, MAX_SEATS, OFFER_DATE, priceText, publicError, stamp, statusLabel } from "@/lib/winter";
import { api, Artwork, Busy, CopyText, Drop, Notice, Sheet } from "../ui";
import EditCourse from "./course";
import { FacultyCards, EditFaculty } from "./faculty";
import { GraduationCap } from "lucide-react";
import type { Instructor } from "@/lib/faculty";
import type { Send } from "./course";

const modeNames={preview:"体验模式",paused:"暂停报名",live:"正在招生"};
const operations={paid:"确认缴费",unpaid:"撤销缴费确认",cancel:"取消并释放名额",delete:"删除取消记录"};
type Op = keyof typeof operations;
type Editing={b:Booking;op:Op};
type Actions={close:()=>void;send:Send;busy:boolean;serverError:string};

function Settings({studio,active,hasBookings,close,send,busy,serverError}:Actions & {studio:Studio;active:Course[];hasBookings:boolean}){
  const [s,update]=useState(studio),[check,ask]=useState(false);
  const live=s.mode==="live";
  function patch(p:Partial<Studio>){update({...s,...p});ask(false)}
  async function save(){
    if(live&&!check){ask(true);return}
    if(await send({action:"studio",studio:s},"招生设置已更新"))close();
  }
  return <Sheet title="招生设置" close={close} busy={busy} footer={<div className="edit-foot">
    {check&&<p className="rehearsal"><Info size={18}/>将开放 {active.length} 个班级，家长提交报名后会实际占用名额。请确认排课和缴费说明。</p>}
    <Notice>{serverError}</Notice>
    <div><button className="ghost" onClick={close} disabled={busy}>取消</button>
    <button className="primary" disabled={busy||(live&&!active.length)} onClick={save}><Busy busy={busy}>{check?"确认开放报名":"保存设置"}</Busy></button></div></div>}>
    <div className="mode-set">
      {(["preview","paused","live"] as Mode[]).map(m=><label key={m} className={"option-box"+(m===s.mode?" chosen":"")}>
        <input type="radio" name="mode" checked={m===s.mode} disabled={m==="preview"&&hasBookings} onChange={()=>patch({mode:m})}/>
        <span><b>{modeNames[m]}</b><small>{m==="preview"?"展示示例课表，可模拟报名，不保存家长资料。":m==="paused"?"展示已选班级，保留记录查询，暂不接受新报名。":"开放小班制报名，满班后自动停止锁位。"}</small></span>
      </label>)}
    </div>
    {s.mode!=="preview"&&<p className="rehearsal"><Info size={16}/>{active.length?"展示班级　"+active.map(c=>c.name).join("、"):"暂无展示班级。请先编辑并勾选“展示这个班级”。"}</p>}
    <div className="enroll-form">
      <label>家长联系渠道<input placeholder="戴老师的微信号或工作电话" value={s.contact} maxLength={180} onChange={e=>patch({contact:e.target.value})}/></label>
      <label>缴费说明<textarea placeholder="如 请联系戴老师，提供报名编号，按通知缴费。" rows={4} maxLength={700} value={s.payment} onChange={e=>patch({payment:e.target.value})}/></label>
    </div>
    <p className="smallprint">以上内容会展示给家长。本站不代收学费，请按实际收款时间确认。仅数学有赠课，需在 {OFFER_DATE} 前完成报名及缴费。物理、化学均不赠课。</p>
  </Sheet>
}
function ManageBooking({edit,course,close,busy,send,serverError}:Actions & {edit:Editing;course?:Course}){
  const {b,op}=edit;
  const [at,set]=useState(()=>cnInput(b.paid||Date.now()));
  const paid=Date.parse(at+":00+08:00");
  const [now]=useState(Date.now);
  async function execute(){
    if(await send({action:"booking",booking:{op,code:b.code,revision:b.revision,...(op==="paid"?{paid}:{})}},"已完成"+operations[op]))close();
  }
  return <Sheet title={op==="paid"&&b.paid?"更正到账时间":operations[op]} close={close} busy={busy} footer={<>
    <button className="ghost" disabled={busy} onClick={close}>返回</button>
    <button className={"primary"+(op==="paid"?"":" danger-bg")} disabled={busy||(op==="paid"&&!Number.isFinite(paid))} onClick={execute}><Busy busy={busy}>{op==="paid"&&b.paid?"保存时间":operations[op]}</Busy></button>
    </>}>
    <h3>{course?.name} · {b.student}</h3>
    <div className="record-lines"><p><span>家长手机</span>{b.mobile}</p><p><span>报名学费</span>{priceText(b.fee)}</p>
      <p><span>报名时间</span>{stamp(b.created)}</p><p><span>报名编号</span>{formatCode(b.code)}</p></div>
    {op==="paid"?<div className="enroll-form">
      <label>实际到账时间（北京时间）<input type="datetime-local" min={cnInput(b.created)} max={cnInput(Math.max(Date.now(),now))} value={at} onChange={e=>set(e.target.value)}/></label>
      <p className="muted">请核对实际收款记录。此操作只登记缴费，不会向家长扣款。</p>
      {offersGift(course?.subject)&&<div className="early"><Gift size={18}/>{eligible({...b,paid},course?.subject)?"满足赠课条件，将标记 1 次价值 250 元的正课。":"未满足早鸟赠课的时间条件。"}</div>}
    </div>:<p className="rehearsal"><Info size={18}/>{op==="unpaid"?"撤销后将恢复为已锁定、待缴费。这不会办理退款。":op==="cancel"?"此操作将取消报名并立即释放 1 个名额。":"将永久删除这条已取消的报名记录及其个人信息，无法恢复。"}</p>}
    <Notice>{serverError}</Notice>
  </Sheet>
}
function download(rows:Booking[],courses:Course[]){
  const cell=(raw:string)=>{
    const value=/^[=+@\-\t\r]/.test(raw.trimStart())?"'"+raw:raw;
    return '"'+value.replaceAll('"','""')+'"';
  };
  const data=[["报名编号","班级","常规时段","学生","家长手机","报名学费（元）","报名状态","报名时间（北京时间）","到账时间（北京时间）","赠课","取消时间"],
    ...rows.map(b=>{
      const c=courses.find(k=>k.id===b.courseId);
      return [formatCode(b.code), c?.name||"", c?hours(c):"",b.student,b.mobile,b.fee===null?"":String(b.fee/100),statusLabel(b),
        stamp(b.created),b.paid?stamp(b.paid):"",eligible(b,c?.subject)?"价值250元正课1次":"",b.cancelled?stamp(b.cancelled):""];
    })].map(r=>r.map(cell).join(",")).join("\r\n");
  const href=URL.createObjectURL(new Blob(["\ufeff"+data],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=href;a.download="MrDai-寒假数理化思维冬令营报名-"+cnInput(Date.now()).slice(0,10)+".csv";
  a.click();setTimeout(()=>URL.revokeObjectURL(href),2000);
}
export default function StudioPanel(){
  const [view,change]=useState<"courses"|"list"|"faculty">("courses");
  const [profile,setProfile]=useState<Instructor|null>(null);
  const [data,apply]=useState<Dashboard|null>(null),[busy,setBusy]=useState(false),[err,warn]=useState(""),[msg,tell]=useState("");
  const [course,edit]=useState<Course|null>(null),[config,open]=useState(false),[booking,setBooking]=useState<Editing|null>(null);
  const [q,search]=useState(""),[category,choose]=useState(""),[filter,status]=useState("");
  const send:Send=async(payload,confirm,file)=>{
    setBusy(true);warn("");tell("");
    try{const d=await api<Dashboard>(payload,file);apply(d);tell(confirm);return true}
    catch(e){warn(publicError(e));return false}
    finally{setBusy(false)}
  };
  const reload=()=>send({action:"dashboard"},"");
  useEffect(()=>{void reload()},[]);
  useEffect(()=>{if(!msg)return;const t=setTimeout(()=>tell(""),3200);return ()=>clearTimeout(t)},[msg]);
  const close=()=>{open(false);edit(null);setBooking(null);setProfile(null);warn("")};
  if(!data)return <main className="wrap studio"><div className="empty">{err?<><Notice>{err}</Notice><button className="ghost" onClick={reload}>重新加载</button></>:<Busy busy={true} text="读取课表与报名记录…">加载</Busy>}</div></main>;
  const {courses,studio,bookings}=data;
  const qualifies=(b:Booking)=>eligible(b,courses.find(c=>c.id===b.courseId)?.subject);
  const used=bookings.filter(b=>!b.cancelled);
  const visible=courses.filter(c=>c.visible);
  const stats=[
    ["展示班级",visible.length,CalendarRange],["占用名额",used.length,UsersRound],
    ["已缴费",used.filter(b=>b.paid).length,WalletCards],["数学获赠正课",used.filter(qualifies).length,Gift]
  ] as const;
  const rows=bookings.filter(b=>(!category||b.courseId===category)&&(!filter||(filter==="gift"?qualifies(b):statusLabel(b)===filter))&&
    (!q.trim()||[b.student,b.mobile,b.code,formatCode(b.code)].some(s=>s.toLowerCase().includes(q.trim().toLowerCase()))));
  const modal={close,busy,serverError:err,send};
  return <main className="wrap studio">
    <div className="studio-head"><div><h1>寒假数理化思维冬令营管理</h1><span className={"mode "+studio.mode}>{modeNames[studio.mode]}</span></div>
      <div><button className="ghost" onClick={()=>void reload()} disabled={busy}><RefreshCw size={17} className={busy?"spin":""}/>刷新</button>
      <button className="primary" onClick={()=>open(true)} disabled={busy}><Settings2 size={18}/>招生设置</button></div></div>
    {msg&&<div role="status" className="toast"><Check size={18}/>{msg}</div>}
    {!config&&!course&&!booking&&!profile&&<Notice>{err}</Notice>}
    {studio.mode==="preview"&&<p className="rehearsal"><Info size={18}/>当前家长端为课表示例。先编辑班级并勾选“展示这个班级”，然后在“招生设置”中选择“正在招生”。</p>}
    <div className="stats">{stats.map(([label,n,Icon])=><div key={label}><span><Icon size={20}/>{label}</span><b>{n}</b></div>)}</div>
    <div className="admin-bar">
      <div className="segmented"><button aria-pressed={view==="courses"} onClick={()=>change("courses")}><CalendarRange size={18}/>班级课表</button>
      <button aria-pressed={view==="list"} onClick={()=>{change("list");choose("");status("");search("")}}><ClipboardList size={18}/>报名名单</button>
      <button aria-pressed={view==="faculty"} onClick={()=>change("faculty")}><GraduationCap size={18}/>师资介绍</button></div>
      {view==="faculty"?null:view==="courses"?<button className="primary" onClick={()=>edit({...emptyCourse,id:crypto.randomUUID()})}><Plus size={18}/>新增班级</button>:
        <button className="ghost" disabled={!rows.length} onClick={()=>download(rows,courses)}><Download size={18}/>导出名单</button>}
    </div>
    {view==="faculty"?<FacultyCards items={data.faculty} onEdit={setProfile}/>:view==="courses"?<div className="admin-courses">{courses.map(c=><article className={"a-course tone-"+art(c)} key={c.id}>
      <div className="a-summary"><Artwork course={c}/><div><h2>{c.name}</h2><p>{hours(c)}　{c.subject}</p></div>
        <span className={"visible-state"+(c.visible?" is-on":"")}>{c.visible?<Eye size={16}/>:<EyeOff size={16}/>}{c.visible?"展示中":!c.revision?"待设置":"已隐藏"}</span>
      </div>
      <div className="a-info"><span>{dateRange(c)}{c.lessons.length?" · "+c.lessons.length+" 讲":""}</span><span>{priceText(c.price)}</span></div>
      <div className="progress-row"><progress value={c.taken} max={MAX_SEATS} aria-label="名额使用情况"/><b>{c.taken} / {MAX_SEATS} 人</b></div>
      <div className="a-buttons">
        <button className="link" onClick={()=>{choose(c.id);status("");search("");change("list")}}>查看名单</button>
        <button className="ghost" onClick={()=>edit({...c,id:crypto.randomUUID(),name:c.name+"（副本）",visible:false,taken:0,revision:0})}><CopyPlus size={16}/>复制</button>
        <button className="primary" onClick={()=>edit(c)}><Pencil size={16}/>编辑</button></div>
    </article>)}</div>:<>
      <div className="search-line"><input type="search" placeholder="学生、手机号或报名编号" aria-label="搜索报名名单" value={q} onChange={e=>search(e.target.value)}/>
        <Drop value={category} label="筛选班级" change={choose}><option value="">全部班级</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Drop>
        <Drop value={filter} label="筛选状态" change={status}><option value="">全部状态</option>{["已锁定","已缴费","已取消"].map(i=><option key={i}>{i}</option>)}<option value="gift">数学获赠正课</option></Drop>
      </div>
      <p className="smallprint">共 {rows.length} 条记录 · 名单含联系方式，请仅用于本次报名管理。所有时间均为北京时间。</p>
      {!rows.length?<div className="empty"><ClipboardList size={34}/>{bookings.length?"没有符合条件的记录":"尚无正式报名"}</div>:
        <div className="roster">{rows.map(b=><article key={b.code} className="entry">
          <div className="entry-info">
            <div><strong>{b.student}</strong><p><a href={"tel:"+b.mobile}>{b.mobile}</a> <CopyText value={b.mobile}/></p></div>
            <div><b>{courses.find(c=>c.id===b.courseId)?.name}</b><p>{formatCode(b.code)}</p></div>
            <div><b>{priceText(b.fee)} · {statusLabel(b)}</b><p>报名　{stamp(b.created)}</p>
              {b.paid&&<p>到账　{stamp(b.paid)}</p>}{b.cancelled&&<p>取消　{stamp(b.cancelled)}</p>}</div>
          </div>
          <div className="entry-ops">
            {qualifies(b)&&<span><Gift size={17}/>赠正课 1 次</span>}
            {!b.cancelled?(b.paid?<><button className="link danger" onClick={()=>setBooking({b,op:"unpaid"})}>撤销缴费确认</button><button className="ghost" onClick={()=>setBooking({b,op:"paid"})}>更正到账时间</button></>:
              <><button className="link danger" onClick={()=>setBooking({b,op:"cancel"})}>取消报名</button>
                <button className="primary" onClick={()=>setBooking({b,op:"paid"})}>确认缴费</button></>):
            <button className="link danger" onClick={()=>setBooking({b,op:"delete"})}>删除取消记录</button>}
          </div>
        </article>)}</div>}
    </>}
    {profile&&<EditFaculty profile={profile} {...modal}/>}
    {course&&<EditCourse course={course} studio={studio} {...modal}/>}
    {config&&<Settings studio={studio} active={visible} hasBookings={!!used.length} {...modal}/>}
    {booking&&<ManageBooking edit={booking} course={courses.find(c=>c.id===booking.b.courseId)} {...modal}/>}
  </main>
}
