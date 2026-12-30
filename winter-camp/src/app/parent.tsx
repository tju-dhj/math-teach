"use client";
import { hostingLabel } from "@/lib/winter";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { BadgeCheck, CalendarClock, ChevronDown, ClipboardList, Gift, Info, LockKeyhole, Search, ShieldCheck, TicketCheck } from "lucide-react";
import { irregular, campRate, dateRange, eligible, offersGift, endOfCourse, formatCode, GIFT_END, hours, MAX_SEATS, normalCode, priceText, publicError, stamp, statusLabel } from "@/lib/winter";
import type { Catalog, Course, Proof, Slip, Studio } from "@/lib/winter";
import { withCurrentPoster } from "@/lib/months";
import { api, Busy, CampSummary, CopyText, CourseStrip, Facts, FeeInfo, Notice, Sheet, Syllabus } from "./ui";

const DEVICE="md-winter-2027-keys", PREVIEW="md-winter-2027-rehearsal";
type Saved = {code:string;key:string};
function getArray<T>(id:string):T[] {
  try{const v=JSON.parse(localStorage.getItem(id)||"[]");return Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[]}catch{return []}
}
function put(id:string,rows:unknown[]){
  try{localStorage.setItem(id,JSON.stringify(rows.slice(0,25)));return true}catch{return false}
}
export function readDemo(){return getArray<Slip>(PREVIEW).filter(b=>b.demo&&b.course&&b.code)}
export function saveDemo(rows:Slip[]){put(PREVIEW,rows)}
function newKey(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("")}
type Shared = {catalog:Catalog;demo:Slip[];updateDemo:(rows:Slip[])=>void;refresh:()=>Promise<Catalog|undefined>;close:()=>void};
type EnrollmentProps = Shared & {course:Course;begin:boolean;showMine:()=>void};
function Early({now}:{now:number}) {
  if(now>=GIFT_END)return null;
  return <aside className="early"><Gift size={19}/><span>1 月 11 日前报名数学并缴费，赠 <b>1 次价值 250 元的正课</b>。</span></aside>
}
function Rehearsal(){return <p className="rehearsal"><Info size={17}/>当前为报名体验，使用示例信息，不占用正式名额，也无需缴费。</p>}
function Receipt({b,studio,courses,now,onCancel}:{b:Slip;studio:Studio;courses:Course[];now:number;onCancel?:()=>void}){
  return <>
    <div className={"receipt-status"+(b.cancelled?" voided":"")}>
      {b.cancelled?<CalendarClock/>:b.paid?<BadgeCheck/>:<TicketCheck/>}
      <div><strong>{b.demo?"体验 · ":""}{statusLabel(b)}{!b.paid&&!b.cancelled?"名额":""}</strong>
      <p>{b.cancelled?"名额已释放":b.demo?"仅保存在本机，未产生正式报名。":b.paid?"戴老师已确认到账。":studio.payment?"请按下方说明完成缴费。":"缴费方式待公布，请留意戴老师的通知。"}</p></div>
    </div>
    <CourseStrip course={b.course}/>
    <div className="record-lines">
      <p><span>报名编号</span><b className="code">{formatCode(b.code)}</b><CopyText value={formatCode(b.code)}/></p>
      <p><span>上课日期</span>{dateRange(b.course)}</p>
      <p><span>上课地点</span>{b.course.location||"待公布"}</p>
      <p><span>{campRate(b.course,b.fee)?"标准学费":"报名学费"}</span>{priceText(b.fee)}</p>
      <p><span>学生</span>{b.student}</p><p><span>家长手机</span>{b.mobile}</p>
      <p><span>报名时间</span>{stamp(b.created)}</p>
      {b.paid!==null&&<p><span>到账时间</span>{stamp(b.paid)}</p>}
      {b.cancelled!==null&&<p><span>取消时间</span>{stamp(b.cancelled)}</p>}
    </div>
    {!b.cancelled&&<>
      {offersGift(b.course.subject) && (eligible(b,b.course.subject) ? <aside className="early"><Gift size={18}/>已获赠 1 次价值 250 元的正课</aside>:
      b.paid?<p className="muted">本次报名未满足早鸟赠课的时间条件。</p>:<Early now={now}/>)}
      {!b.demo&&<FeeInfo studio={studio} course={b.course} fee={b.fee} summary={false}/>}
      {!b.demo&&!b.paid&&!studio.payment&&<p className="muted">缴费方式待公布。名额已为您保留，请等待戴老师通知。</p>}
      {b.paid!==null&&<p className="muted">如需调整班级或取消，请联系戴老师。</p>}
      <details className="inner-details"><summary>查看完整课程安排<ChevronDown size={18}/></summary><Syllabus course={withCurrentPoster(b.course,courses,studio.contact)}/></details>
      {onCancel&&!b.paid&&<button className="link danger" onClick={onCancel}>{b.demo?"取消体验报名":"取消报名并释放名额"}</button>}
    </>}
    {!b.demo&&<p className="smallprint">请保存报名编号。换设备时，可用编号和报名手机号在“我的报名”查询。请勿将回执转发给他人。</p>}
  </>
}
export function Enrollment({course:c,catalog,begin,demo,updateDemo,refresh,close,showMine}:EnrollmentProps){
  const [form,setForm]=useState(begin),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,finish]=useState<Slip|null>(null);
  const [student,setName]=useState(""),[phone,setPhone]=useState(""),[consent,setConsent]=useState(false);
  const [storageWarning,setStorage]=useState(false);
  const secret=useRef("");
  const [base]=useState(catalog.studio);
  const preview=base.mode==="preview";
  const latest=catalog.courses.find(x=>x.id===c.id);
  const ended=endOfCourse(c)<=catalog.now;
  const stale=catalog.studio.revision!==base.revision || !latest || latest.revision!==c.revision;
  const full=(latest?.taken||0)>=MAX_SEATS;
  const enrolled=preview&&demo.some(b=>b.courseId===c.id&&!b.cancelled);
  const stop=stale||ended||full||base.mode==="paused";
  const action=stale?"请重新选课":ended?"课程已结束":full?"已满班":base.mode==="paused"?"暂停报名":enrolled?"查看我的报名":preview?"体验报名":"立即报名";
  async function submit(e:FormEvent){
    e.preventDefault();if(stop||busy)return;
    if(enrolled){showMine();return;}
    setError("");
    if(!preview){
      if(!student.trim())return setError("请填写学生姓名或昵称。");
      if(!/^1[3-9]\d{9}$/.test(phone.trim()))return setError("请填写正确的 11 位家长手机号。");
      if(!consent)return setError("请阅读并同意本次报名信息的使用说明。");
    }
    setBusy(true);
    try{
      if(preview){
        const latest=await refresh();
        if(!latest || latest.studio.mode!=="preview")throw new Error("课程状态已更新，请重新选课。");
        const now=Date.now();
        const b:Slip={code:"DEMO"+newKey().slice(0,12).toUpperCase(),course:c,courseId:c.id,student:"体验同学",mobile:"演示号码",
          created:now,paid:null,cancelled:null,revision:0,fee:c.price,demo:true};
        updateDemo([b,...demo].slice(0,25));finish(b);
      }else{
        if(!secret.current)secret.current=newKey();
        const result=await api<Slip>({action:"reserve",key:secret.current,consent,student:student.trim(),mobile:phone.trim(),
          courseId:c.id,revision:c.revision,studioRevision:base.revision});
        const keys=getArray<Saved>(DEVICE).filter(k=>k.code!==result.code);
        setStorage(!put(DEVICE,[{key:secret.current,code:result.code},...keys]));
        finish(result);void refresh();
      }
    }catch(e){setError(publicError(e));void refresh()}
    finally{setBusy(false)}
  }
  if(done)return <Sheet title={preview?"报名体验完成":"报名回执"} close={close} footer={<><button className="ghost" onClick={close}>完成</button><button className="primary" onClick={showMine}>我的报名</button></>}>
    <Receipt courses={catalog.courses} b={done} studio={base} now={catalog.now}/>{storageWarning&&<Notice>当前浏览器未保存记录，请记下报名编号。</Notice>}
  </Sheet>;
  return <Sheet title={form?(preview?"体验报名":"确认报名"):"课程详情"} close={close} busy={busy}
    footer={form?<><button className="ghost" disabled={busy} onClick={()=>{setForm(false);setError("")}}>查看详情</button>
      <button key="submit" className="primary" form="reserve-form" type="submit" disabled={busy||stop}><Busy busy={busy} text="正在锁定…">{stop?action:enrolled?"我的报名":preview?"模拟锁定名额":<><LockKeyhole size={17}/>确认锁定名额</>}</Busy></button></>
      :<><button className="ghost" onClick={close}>返回选课</button><button key="continue" type="button" className="primary" disabled={stop} onClick={(e)=>{e.preventDefault();if(enrolled)showMine();else setForm(true)}}>{action}</button></>}>
    <CourseStrip course={c}/>
    {form?<form className="enroll-form" id="reserve-form" onSubmit={submit}>
      <div className="confirm-meta"><span>{dateRange(c)}</span><span>{campRate(c)?"全程 ":""}{priceText(c.price)}</span></div>
      <CampSummary course={c}/>
      <p className="muted place-note">{c.location||"上课地点待公布"}</p>
      {!preview&&<><FeeInfo studio={base} course={c} summary={false}/><p className="lock-note"><Info size={16}/>提交后锁定名额，无需在线付款。{!base.payment?"缴费方式待公布。":""}</p></>}
      {irregular(c)&&<p className="muted">部分课次的上课时间不同，请以课程详情为准。</p>}
      {preview&&<Rehearsal/>}
      <label>学生姓名或昵称<input name="student" autoComplete="off" maxLength={24} placeholder="请输入学生姓名或昵称" disabled={preview||busy} value={preview?"体验同学":student} onChange={e=>setName(e.target.value)}/></label>
      <label>家长手机号<input name="mobile" autoComplete="tel-national" inputMode="numeric" type="tel" maxLength={11} placeholder="请输入 11 位手机号码" disabled={preview||busy} value={preview?"演示号码，无需填写":phone} onChange={e=>setPhone(e.target.value.replace(/\D/g,""))}/></label>
      {offersGift(c.subject)&&<Early now={catalog.now}/>}
      {!preview&&<>
        <p className="care"><ShieldCheck size={18}/>学生姓名或昵称和家长手机号加密保存在{hostingLabel[catalog.hosting]}，仅供工作室核对报名、确认缴费和发送上课通知。如需更正或删除信息，请联系戴老师。</p>
        <label className="check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>我是学生家长或监护人，已核对班级和时间，同意工作室按上述用途在{hostingLabel[catalog.hosting]}保存报名资料。</label>
      </>}
      <Notice>{error||(stale?"课表刚刚更新，请关闭后重新选择。":"")}</Notice>
    </form>:<><Facts course={c}/><FeeInfo studio={base} course={c} summary={false}/><Syllabus course={c}/>{offersGift(c.subject)&&<Early now={catalog.now}/>}</>}
  </Sheet>;
}
export function MyBookings({catalog,demo,updateDemo,refresh,close}:Shared){
  const preview=catalog.studio.mode==="preview";
  const [rows,setRows]=useState<Slip[]>([]),[current,select]=useState<Slip|null>(null),[proof,setProof]=useState<Proof|null>(null);
  const [busy,setBusy]=useState(false),[error,warn]=useState(""),[manual,setManual]=useState(false),[confirm,setConfirm]=useState(false);
  const [phone,setPhone]=useState(""),[code,setCode]=useState("");
  const keys=useMemo(()=>getArray<Saved>(DEVICE).filter(x=>typeof x.key==="string"&&x.code),[]);
  useEffect(()=>{
    if(preview||!keys.length)return;
    let active=true;setBusy(true);api<Slip[]>({action:"mine",keys:keys.map(x=>x.key)}).then(list=>{if(active)setRows(list)})
      .catch(e=>{if(active)warn(publicError(e))}).finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[preview,keys]);
  const list=preview?demo:rows;
  const lookup=async(e:FormEvent)=>{
    e.preventDefault();warn("");
    if(!/^[A-F0-9]{16}$/.test(normalCode(code))||!/^1[3-9]\d{9}$/.test(phone))return warn("请输入 16 位报名编号和报名时的 11 位手机号。");
    const data={code:normalCode(code),mobile:phone};setBusy(true);
    try{const b=await api<Slip>({action:"lookup",proof:data});setProof(data);select(b);}
    catch(e){warn(publicError(e))}finally{setBusy(false)}
  };
  async function cancel(){
    if(!current||busy)return;setBusy(true);warn("");
    try{
      const result:Slip=current.demo?{...current,cancelled:Date.now()}:await api<Slip>({action:"cancel",proof});
      const updated=list.map(x=>x.code===result.code?result:x);
      if(preview)updateDemo(updated);else setRows(updated);
      select(result);setConfirm(false);void refresh();
    }catch(e){warn(publicError(e))}finally{setBusy(false)}
  }
  const back=()=>{warn("");setConfirm(false);select(null);setManual(false);setProof(null)};
  if(current)return <Sheet title={confirm?"确认取消报名":"报名详情"} close={close} busy={busy}
    footer={confirm?<><button className="ghost" onClick={()=>setConfirm(false)} disabled={busy}>保留名额</button><button className="primary danger-bg" onClick={cancel} disabled={busy}><Busy busy={busy}>确认释放名额</Busy></button></>:
      <><button className="ghost" onClick={back}>报名列表</button><button className="primary" onClick={close}>完成</button></>}>
    {confirm?<><CourseStrip course={current.course}/><p className="readable">取消后，名额会立即释放。如需再次报名，将以当时的剩余名额为准。</p></>:
      <Receipt courses={catalog.courses} b={current} studio={catalog.studio} now={catalog.now} onCancel={()=>setConfirm(true)}/>}
    <Notice>{error}</Notice>
  </Sheet>
  return <Sheet title="我的报名" close={close} busy={busy} footer={<button className="primary" onClick={close}>返回选课</button>}>
    {preview&&<Rehearsal/>}
    <div className="saved-list">
      {!list.length?<div className="empty"><ClipboardList size={38}/><strong>{busy?"正在查询…":"这台设备还没有报名记录"}</strong>
        <p>{preview?"体验报名后，可在这里查看模拟回执。":"已在其他设备报名？可用报名编号查询。"}</p></div>:
        list.map(b=><button key={b.code} className="saved" onClick={()=>{setProof({key:keys.find(x=>x.code===b.code)?.key||""});select(b);warn("")}}>
          <span className="saved-top"><b>{b.course.name}</b><em className={b.cancelled?"cancel-label":""}>{statusLabel(b)}</em></span>
          <span>{b.student}　{hours(b.course)}</span><span>{formatCode(b.code)}</span>
        </button>)}
    </div>
    {!preview&&<><button type="button" className="lookup-btn" onClick={()=>{setManual(!manual);warn("")}}><Search size={17}/>用报名编号查询<ChevronDown className={manual?"flipped":""} size={17}/></button>
      {manual&&<form className="enroll-form" onSubmit={lookup}>
        <label>报名编号<input autoComplete="off" placeholder="回执上的 16 位编号" maxLength={24} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></label>
        <label>家长手机号<input type="tel" inputMode="numeric" maxLength={11} value={phone} onChange={e=>setPhone(e.target.value.replace(/\D/g,""))} placeholder="报名时填写的手机号"/></label>
        <button className="ghost" type="submit" disabled={busy}><Busy busy={busy}>查询报名</Busy></button>
        {catalog.studio.contact&&<p className="muted">忘记编号请联系戴老师　{catalog.studio.contact}</p>}
      </form>}
    </>}
    <Notice>{error}</Notice>
  </Sheet>
}
