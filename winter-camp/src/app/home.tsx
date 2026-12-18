"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, ClipboardList, Clock3, Gift, LayoutGrid, List, Snowflake, UsersRound, ChevronDown, Info, ContactRound, BadgeCheck, CalendarClock, GraduationCap } from "lucide-react";
import { art, campRate, PER_LESSON, courseLabel, hasWinterDates, dateLabel, dateRange, endOfCourse, GIFT_END, hours, irregular, MAX_SEATS, OFFER_DATE, priceText, STUDIO } from "@/lib/winter";
import type {Catalog, Course, Slip, Lesson} from "@/lib/winter";
import { api, Artwork, Brand, Drop, FeeInfo, Notice, Sheet, TeacherContact } from "./ui";
import { Enrollment, MyBookings, readDemo, saveDemo } from "./parent";

function Offer({click,expired}:{click:()=>void;expired:boolean}){
  if(expired)return <div className="expired"><CalendarClock size={22}/>查看上课时间，选择适合孩子的班级</div>;
  return <button className="offer" onClick={click} aria-label="查看早鸟赠课说明">
    <img src="/gift.webp" width="86" height="86" alt=""/>
    <span className="offer-message"><span>1 月 11 日前报名并缴费</span><b>赠送 <em>1 次</em> 价值 <em>¥250</em> 的正课</b></span>
    <span className="offer-edge">早鸟礼</span>
  </button>
}
function Status({course:c}:{course:Course}){
  const available=MAX_SEATS-c.taken;
  return <span className={"seats"+(available<=0?" full":available<=3?" few":"")}><UsersRound size={17}/>{available>0?<>剩余 <b>{available}</b> 个名额</>:"名额已满"}</span>;
}
export default function Home({initial}:{initial:Catalog}){
  const [data,setData]=useState(initial),[warning,setWarning]=useState("");
  const [grade,setGrade]=useState("全部"),[subject,setSubject]=useState("全部"),[view,setView]=useState<"cards"|"timetable">("cards"),[day,setDay]=useState("");
  const [selected,select]=useState<Course|null>(null),[signing,sign]=useState(false),[mine,setMine]=useState(false),[offer,setOffer]=useState(false);
  const [demo,setDemo]=useState<Slip[]>([]),[nav,setNav]=useState("classes");
  const preview=data.studio.mode==="preview",paused=data.studio.mode==="paused", expired=data.now>=GIFT_END;
  const refresh=useCallback(async()=>{
    try{const next=await api<Catalog>();setData(next);setWarning("");return next}
    catch{setWarning("最新名额暂时无法加载，请检查网络后刷新。");}
  },[]);
  useEffect(()=>{
    setDemo(readDemo());
    const focus=()=>{if(!document.hidden){void refresh();setDemo(readDemo());}};
    const timer=setInterval(focus,30000);
    window.addEventListener("focus",focus);
    document.addEventListener("visibilitychange",focus);
    const scroll=()=>{const guide=document.getElementById("guide"); setNav(guide&&guide.getBoundingClientRect().top<window.innerHeight*.48?"guide":"classes")};
    window.addEventListener("scroll",scroll,{passive:true});
    return ()=>{clearInterval(timer);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);window.removeEventListener("scroll",scroll)};
  },[refresh]);
  function updateDemo(rows:Slip[]){saveDemo(rows);setDemo(rows);}
  function open(c:Course,form:boolean){select(c);sign(form)}
  const courses=useMemo(()=>data.courses.map(c=>preview?{...c,taken:demo.filter(b=>b.courseId===c.id&&!b.cancelled).length}:c),[data,preview,demo]);
  const grades=Array.from(new Set(courses.map(c=>c.grade)));
  const subjects=Array.from(new Set(courses.map(c=>c.subject)));
  const cleanGrade=grades.includes(grade)?grade:"全部";
  const cleanSubject=subjects.some(s=>s===subject)?subject:"全部";
  const filtered=courses.filter(c=>(cleanGrade==="全部"||c.grade===cleanGrade)&&(cleanSubject==="全部"||c.subject===cleanSubject));
  const days=Array.from(new Set(filtered.flatMap(c=>c.lessons.map(l=>l.date).filter(Boolean)))).sort();
  const pickDay=days.includes(day)?day:"";
  const rows=filtered.flatMap<{c:Course;lesson?:Lesson}>(c=>pickDay?c.lessons.filter(l=>l.date===pickDay).map(l=>({c,lesson:l})): [{c,lesson:undefined}])
     .sort((a,b)=>hours(a.c,a.lesson).localeCompare(hours(b.c,b.lesson)));
  const isCamp=filtered.length>0&&filtered.every(hasWinterDates);
  const rate=filtered.length>0&&filtered.every(c=>campRate(c))?filtered[0]:undefined;
  const noticeItems=[
    ...(isCamp?[["哪几天上课？","年前共 8 讲，1 月 23 日至 26 日、28 日至 31 日上课，1 月 27 日休息。年后共 5 讲，2 月 14 日至 16 日、18 日至 19 日上课，2 月 17 日休息。点击“课程详情”可查看每一讲的主题与时间。"]]:[]),
    ["怎样锁定名额？","每班限 12 人。选择班级，核对课程时间，填写学生姓名或昵称和家长手机号，提交成功即锁定 1 个名额。满班后停止报名。"],
    ["怎样领取早鸟赠课？",(expired?"本次早鸟赠课活动已结束。":"活动截至 "+OFFER_DATE+"。在此之前完成报名并缴费，可获赠 1 次价值 250 元的正课。赠课资格按实际到账时间确认，单独锁定名额不计入。")],
    ["如何查看、取消或更改报名？","本机报名可在“我的报名”查看，换设备后请用报名编号和家长手机号查询。未缴费可自行取消并释放名额，已缴费或需换班请联系戴老师。"],
    ["报名信息会如何使用？","请由家长或监护人填写。学生可用昵称。姓名或昵称及家长手机号加密保存在 Railway 新加坡服务器，用于报名核对、缴费确认和上课通知。报名名单仅工作室管理员可见。如需更正或删除信息，请联系戴老师。"],
  ];
  return <>
    <header className="topbar"><div className="wrap header-row">
      <Brand/>
      <nav aria-label="主要导航">
        <a href="#classes" className={nav==="classes"&&view==="cards"?"on":""} onClick={()=>setView("cards")}>选课报名</a>
        <a href="#classes" className={nav==="classes"&&view==="timetable"?"on":""} onClick={()=>setView("timetable")}>上课时间表</a>
        <a href="#guide" className={nav==="guide"?"on":""}>报名须知</a>
      </nav>
      <button className="my-btn" onClick={()=>setMine(true)}><ClipboardList size={19}/>我的报名</button>
    </div></header>
    <main>
      <section className="hero">
        <div className="hero-art" aria-hidden="true"><img src="/winter.webp" width={1728} height={864} alt="" fetchPriority="high"/></div>
        <div className="wrap hero-main">
          <div className="hero-copy">
            <div className="eyebrow"><Snowflake size={19}/>2027 · 上海嘉定<span>招生报名</span></div>
            <h1 aria-label="寒假数学思维冬令营">寒假数学思维<span>冬令营<svg viewBox="0 0 176 18" fill="none" aria-hidden="true"><path d="M4 13Q75 -2 171 8M26 16Q82 6 149 9" stroke="#FFAD28" strokeWidth="5" strokeLinecap="round"/></svg></span></h1>
            <p>每班限 <b>12</b> 人，<span>选择合适的时段，</span>提前锁定名额。</p>
            <Offer expired={expired} click={()=>setOffer(true)}/>
          </div>
        </div>
      </section>
      <section className="wrap classes" id="classes">
        <div className="section-head"><div className="heading"><h2>{view==="cards"?"选择班级":"上课时间表"}</h2>
          {preview?<span className="sample-flag"><Info size={15}/>课表示例，暂未开放正式报名</span>:paused?<span className="sample-flag">已暂停报名</span>:<span className="sample-flag live-now"><BadgeCheck size={17}/>{!courses.length?"待公布":courses.every(c=>c.taken>=MAX_SEATS)?"全部满班":courses.every(c=>endOfCourse(c)<=data.now)?"课程已结束":"开放报名 · 每班 12 人"}</span>}
        </div>
        <div className="segmented"><button aria-pressed={view==="cards"} onClick={()=>setView("cards")}><LayoutGrid size={17}/>班级</button>
          <button aria-pressed={view==="timetable"} onClick={()=>setView("timetable")}><List size={18}/>课表</button></div>
        </div>
        <div className="filters">
          {grades.length>1 && <div className="tabs" role="group" aria-label="筛选年级">{["全部",...grades].map(g=>
            <button key={g} aria-pressed={cleanGrade===g} onClick={()=>{setGrade(g);setDay("")}}>{g==="全部"?"全部年级":g}</button>)}</div>}
          {subjects.length>1&&<Drop value={cleanSubject} label="筛选科目" change={setSubject}><option value="全部">全部科目</option>{subjects.map(s=><option key={s}>{s}</option>)}</Drop>}
          {view==="timetable"&&days.length>0&&<Drop value={pickDay} label="筛选上课日期" change={setDay}><option value="">全部日期</option>{days.map(d=><option value={d} key={d}>{dateLabel(d,true)}</option>)}</Drop>}
        </div>
        {warning&&<Notice>{warning}<button className="link" onClick={()=>void refresh()}>刷新</button></Notice>}
        {!filtered.length?<div className="empty"><CalendarClock size={34}/><strong>{courses.length?"这个年级暂未安排该科目":"班级安排待公布"}</strong>
          {courses.length>0&&<button className="link" onClick={()=>{setGrade("全部");setSubject("全部")}}>查看所有班级</button>}</div>:view==="cards"?
          <div className="course-grid">{filtered.map(c=>{
            const full=c.taken>=MAX_SEATS,ended=endOfCourse(c)<=data.now,closed=full||paused||ended;
            const label=courseLabel(c.name);
            const period=Number(c.start.slice(0,2))<12?"上午班":Number(c.start.slice(0,2))>=18?"晚间班":"下午班";
            const enrolled=preview&&demo.some(b=>b.courseId===c.id&&!b.cancelled);
            return <article className={"course tone-"+art(c)} key={c.id}>
              <button className="course-top" onClick={()=>open(c,false)} aria-label={"查看"+c.name+"的课程安排"}>
                <div><h3>{label.title}</h3><span className="subject-label">{label.level||period}{c.lessons.length>0&&<> · {c.lessons.length} 讲</>}</span></div>
                <Artwork course={c}/>
              </button>
              <div className="course-body">
                <p className="time"><Clock3 size={18}/>{hours(c)}{irregular(c)&&<small>常规</small>}</p>
                <p className="date"><CalendarDays size={17}/>{dateRange(c)}</p>
                <div className="seat-line"><Status course={c}/>{c.price!==null&&<span className="fee">{campRate(c)?priceText(PER_LESSON)+" / 次":priceText(c.price)}</span>}</div>
                <div className="course-actions">
                  <button className="ghost" onClick={()=>open(c,false)}>课程详情</button>
                  <button className="primary" onClick={()=>enrolled?setMine(true):open(c,true)} disabled={closed}>
                    {ended?"已结束":full?"已满班":paused?"暂停报名":enrolled?"查看报名":preview?"体验报名":"立即报名"}</button>
                </div>
              </div>
            </article>
          })}</div>:
          <div className="timetable">
            <div className="tt-row tt-head"><span>上课时段</span><span>班级</span><span>{pickDay?"本讲内容":"上课日期"}</span><span>剩余名额</span><span>选课</span></div>
            {rows.map(({c,lesson},i)=><div className={"tt-row tone-"+art(c)} key={c.id+i}>
              <span className="tt-time">{hours(c,lesson)}</span><button className="tt-name" onClick={()=>open(c,false)}><Artwork course={c}/><span>{courseLabel(c.name).title}{courseLabel(c.name).level&&<em>{courseLabel(c.name).level}</em>}</span></button>
              <span className="tt-day">{lesson?lesson.title||"内容待公布":dateRange(c)}{!lesson&&irregular(c)&&" · 部分时段有调整"}</span>
              <Status course={c}/><button className="ghost" onClick={()=>open(c,false)}>详情与报名</button>
            </div>)}
          </div>}
      </section>
      <section className="wrap guide" id="guide"><div className="heading"><h2>报名须知</h2></div>
        <FeeInfo studio={data.studio} course={rate}/>
        <div className="guide-rows">
          {noticeItems.map(([q,a],i)=>{const Icon=(isCamp?[CalendarDays,BadgeCheck,Gift,BookOpen,ContactRound]:[BadgeCheck,Gift,BookOpen,ContactRound])[i];return <details key={q}><summary><Icon size={20}/>{q}<ChevronDown size={19}/></summary><p>{a}</p></details>})}
        </div>
        {!preview&&!data.studio.contact&&<p className="contact"><ContactRound size={20}/>联系方式待公布</p>}
      </section>
    </main>
    <footer className="wrap page-end"><span>{STUDIO}</span><a href="/admin"><GraduationCap size={17}/>老师管理</a></footer>
    {offer&&<Sheet title="早鸟赠课" close={()=>setOffer(false)} footer={<button className="primary" onClick={()=>{setOffer(false);document.querySelector("#classes")?.scrollIntoView()}}>选择班级</button>}>
      <div className="gift-intro"><img src="/gift.webp" alt="" width="98" height="98"/><b>赠送 1 次价值 250 元的正课</b></div>
      <p className="readable">活动截至 <b>{OFFER_DATE}</b>。请在截止时间内完成报名并缴费。戴老师核对实际到账时间后，可在“我的报名”中查看赠课资格。</p>
      <p className="muted">仅锁定名额还不能获得赠课。{preview?"当前为课表示例，体验报名不会占用正式名额。":"请联系戴老师确认实缴金额和缴费方式。"}</p>
      {!preview&&<TeacherContact contact={data.studio.contact}/>}
    </Sheet>}
    {selected&&<Enrollment course={selected} catalog={data} begin={signing} demo={demo} updateDemo={updateDemo} refresh={refresh} close={()=>select(null)} showMine={()=>{select(null);setMine(true)}}/>}
    {mine&&<MyBookings catalog={data} demo={demo} updateDemo={updateDemo} refresh={refresh} close={()=>setMine(false)}/>}
  </>
}
