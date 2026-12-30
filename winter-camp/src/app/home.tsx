"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, ClipboardList, Clock3, Gift, LayoutGrid, List, Snowflake, UsersRound, ChevronDown, Info, ContactRound, BadgeCheck, GraduationCap, ArrowRight, ChevronRight } from "lucide-react";
import { art, campRate, hasScienceDates, offersGift, pageTitle, subjectLinks, PER_LESSON, courseLabel, hasWinterDates, dateLabel, dateRange, endOfCourse, GIFT_END, hours, irregular, MAX_SEATS, OFFER_DATE, priceText, STUDIO } from "@/lib/winter";
import type {Catalog, Course, Slip, Lesson, Subject} from "@/lib/winter";
import { api, Artwork, CampSummary, Brand, Drop, FeeInfo, Notice, Sheet, TeacherContact } from "./ui";
import { Faculty, Pending, PosterView, SubjectBar } from "./showcase";
import { Enrollment, MyBookings, readDemo, saveDemo } from "./parent";
import { ClassCalendar } from "./class-calendar";
import { withCurrentPoster } from "@/lib/months";
import { hostingLabel } from "@/lib/winter";
import Filing from "./filing";

function Offer({click,expired}:{click:()=>void;expired:boolean}){
  if(expired)return null;
  return <button className="early-strip" onClick={click} aria-label="查看数学早鸟赠课说明">
    <Gift size={21}/><b>数学早鸟礼</b>
    <span>报名并缴费，1 月 10 日 23:59 截止</span><strong>赠 1 次价值 250 元的正课</strong><ChevronRight size={18}/>
  </button>
}
function ClassType(){
  return <span className="seats"><UsersRound size={17}/>小班制</span>;
}
export default function Home({initial,initialSubject="数学"}:{initial:Catalog;initialSubject?:Subject}){
  const [data,setData]=useState(initial),[warning,setWarning]=useState("");
  const [grade,setGrade]=useState("全部"),[subject,setSubject]=useState<Subject>(initialSubject),[view,setView]=useState<"cards"|"timetable">("cards"),[day,setDay]=useState("");
  const [selected,select]=useState<Course|null>(null),[signing,sign]=useState(false),[mine,setMine]=useState(false),[offer,setOffer]=useState(false);
  const [facultyKey,resetFaculty]=useState(0);
  const [poster,setPoster]=useState<Course|null>(null);
  const [demo,setDemo]=useState<Slip[]>([]),[nav,setNav]=useState("classes");
  const preview=data.studio.mode==="preview",paused=data.studio.mode==="paused", expired=data.now>=GIFT_END;
  const refresh=useCallback(async()=>{
    try{const next=await api<Catalog>();setData(next);setWarning("");return next}
    catch{setWarning("最新名额暂时无法加载，请检查网络后刷新。");}
  },[]);
  useEffect(()=>{
    setDemo(readDemo());
    // Keep links shared before posters moved to individual courses working.
    const followOldLink=()=>{
      if(window.location.hash!=="#posters")return;
      window.history.replaceState(window.history.state,"","#classes");
      document.getElementById("classes")?.scrollIntoView({behavior:"instant"});
    };
    followOldLink();
    window.addEventListener("hashchange",followOldLink);
    const focus=()=>{if(!document.hidden){void refresh();setDemo(readDemo());}};
    const timer=setInterval(focus,30000);
    window.addEventListener("focus",focus);
    document.addEventListener("visibilitychange",focus);
    const scroll=()=>{
      const active=["guide","faculty","calendar","classes"].find(id=>(document.getElementById(id)?.getBoundingClientRect().top??Infinity)<window.innerHeight*.38);
      setNav(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3?"guide":active||"classes");
    };
    scroll();
    window.addEventListener("scroll",scroll,{passive:true});
    return ()=>{clearInterval(timer);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);window.removeEventListener("scroll",scroll);window.removeEventListener("hashchange",followOldLink)};
  },[refresh]);
  function updateDemo(rows:Slip[]){saveDemo(rows);setDemo(rows);}
  function open(c:Course,form:boolean){select(c);sign(form)}
  function courseActions(c:Course){
    const full=c.taken>=MAX_SEATS,ended=endOfCourse(c)<=data.now;
    const enrolled=preview&&demo.some(b=>b.courseId===c.id&&!b.cancelled);
    return <div className="course-actions" role="group" aria-label={c.name}>
      <button className="ghost" type="button" onClick={()=>open(c,false)}>课程详情</button>
      {c.poster&&<button className="ghost" type="button" aria-haspopup="dialog" onClick={()=>setPoster(c)}>课程海报</button>}
      <button className="primary" type="button" onClick={()=>enrolled?setMine(true):open(c,true)} disabled={full||paused||ended}>
        {ended?"已结束":full?"已满班":paused?"暂停报名":enrolled?"查看报名":preview?"体验报名":"立即报名"}</button>
    </div>
  }
  const courses=useMemo(()=>data.courses.map(course=>{
    const c=withCurrentPoster(course,data.courses,data.studio.contact);
    return preview?{...c,taken:demo.filter(b=>b.courseId===c.id&&!b.cancelled).length}:c;
  }),[data,preview,demo]);
  function pick(s:Subject){
    resetFaculty(n=>n+1);setSubject(s);setGrade("全部");setDay("");setView("cards");setOffer(false);
    // Shared URLs select the same subject during server rendering and hydration.
    const url=new URL(window.location.href);
    if(subjectLinks[s])url.searchParams.set("subject",subjectLinks[s]);else url.searchParams.delete("subject");
    window.history.replaceState(window.history.state,"",url);
    document.title=pageTitle(s);
  }
  const listed=courses.filter(c=>c.subject===subject);
  const grades=Array.from(new Set(listed.map(c=>c.grade)));
  const cleanGrade=grades.includes(grade)?grade:"全部";
  const filtered=listed.filter(c=>cleanGrade==="全部"||c.grade===cleanGrade);
  const days=Array.from(new Set(filtered.flatMap(c=>c.lessons.map(l=>l.date).filter(Boolean)))).sort();
  const pickDay=days.includes(day)?day:"";
  const rows=filtered.flatMap<{c:Course;lesson?:Lesson}>(c=>pickDay?c.lessons.filter(l=>l.date===pickDay).map(l=>({c,lesson:l})): [{c,lesson:undefined}])
     .sort((a,b)=>hours(a.c,a.lesson).localeCompare(hours(b.c,b.lesson)));
  const isCamp=subject==="数学"&&listed.length>0&&listed.every(hasWinterDates);
  const isScience=listed.length>0&&listed.every(hasScienceDates);
  const science=isScience&&filtered.length===1?filtered[0]:null;
  const instructor=data.faculty.find(f=>f.subject===subject);
  const gift=offersGift(subject);
  const rate=filtered.length>0&&filtered.every(c=>campRate(c))?filtered[0]:undefined;
  const noticeItems=[
    ...(isScience?[["哪几天上课？","年前 7 讲，1 月 23–26 日、28–30 日。年后 3 讲，2 月 16 日、18–19 日。日历上圈出的日期有课。"]]:[]),
    ...(isCamp?[["哪几天上课？","年前共 8 讲，1 月 23 日至 26 日、28 日至 31 日上课，1 月 27 日休息。年后共 5 讲，2 月 14 日至 16 日、18 日至 19 日上课，2 月 17 日休息。点击“课程详情”可查看每一讲的主题与时间。"]]:[]),
    ["怎样锁定名额？","课程采用小班制。选择班级，核对课程时间，填写学生姓名或昵称和家长手机号，提交成功即锁定 1 个名额。满班后停止报名。"],
    ...(gift?[["怎样领取数学早鸟赠课？",(expired?"本次早鸟赠课活动已结束。":"活动截至 "+OFFER_DATE+"。在此之前完成报名并缴费，可获赠 1 次价值 250 元的正课。赠课资格按实际到账时间确认，单独锁定名额不计入。")]]:[]),
    ["如何查看、取消或更改报名？","本机报名可在“我的报名”查看，换设备后请用报名编号和家长手机号查询。未缴费可自行取消并释放名额，已缴费或需换班请联系戴老师。"],
    ["报名信息会如何使用？","请由家长或监护人填写，学生可用昵称。姓名或昵称及家长手机号加密保存在"+hostingLabel[data.hosting]+"，仅供工作室管理员核对报名、确认缴费和发送上课通知。如需更正或删除信息，请联系戴老师。"],
  ];
  return <>
    <header className="topbar"><div className="wrap header-row">
      <Brand/>
      <nav aria-label="主要导航">
        {([["classes","选课报名"],["calendar","上课日历"],["faculty","师资介绍"],["guide","报名须知"]] as const).filter(([anchor])=>anchor!=="calendar"||days.length>0).map(([anchor,title])=>
          <a href={"#"+anchor} key={anchor} className={nav===anchor?"on":""} aria-current={nav===anchor?"location":undefined}>{title}</a>)}
      </nav>
      <button className="my-btn" onClick={()=>setMine(true)}><ClipboardList size={19}/>我的报名</button>
    </div></header>
    <main>
      <section className="wrap cover" aria-label={subject+"招生介绍"}>
        <div className="landscape">
          <picture aria-hidden="true">
            <source media="(max-width: 690px)" srcSet="/studio/skyline-mobile.webp"/>
            <img className="landscape-art" src="/studio/skyline.webp" alt="" width={2098} height={749} fetchPriority="high"/>
          </picture>
          {isScience&&<span className="founder-caption">创始人 · 戴老师</span>}
          <div className="cover-text">
            <div className="location"><Snowflake size={18}/>2027 · 上海嘉定<Snowflake size={18}/></div>
            <h1>{subject==="数学"||isScience?<>寒假{subject}思维<span>冬令营</span></>:<>{subject}课程<span>{listed.length?"招生报名":"待公布"}</span></>}</h1>
            <p>{subject==="数学"&&isCamp?"六至八年级  ·  13 讲  ·  每讲 2 小时":science?[science.grade,science.lessons.length+" 讲",instructor?.name&&instructor.name+"授课"].filter(Boolean).join("  ·  "):listed.length?"小班制":instructor?instructor.name+" · 课程安排待公布":"师资与招生信息陆续更新"}</p>
            <div className="cover-actions">
              <a className="primary" href="#classes" onClick={()=>{if(!listed.length)pick("数学");else setView("cards")}}>{listed.length?"选课报名":"查看数学班"}<ArrowRight size={18}/></a>
              <a className="cover-link" href="#faculty" onClick={()=>resetFaculty(n=>n+1)}><GraduationCap size={18}/>师资介绍</a>
            </div>
          </div>
        </div>
        {gift&&listed.length>0&&<Offer expired={expired} click={()=>setOffer(true)}/>}
      </section>
      <section className="wrap classes" id="classes">
        <h2 className="sr-title">选择班级</h2>
        <div className="choose-line">
          <SubjectBar courses={courses} pick={pick} subject={subject}/>
          {listed.length>0&&<span className={"sample-flag"+(!preview&&!paused?" live-now":"")} role="status">
            <BadgeCheck size={16}/>{preview?"课表示例，暂未开放正式报名":paused?"已暂停报名":listed.every(c=>endOfCourse(c)<=data.now)?"课程已结束":listed.every(c=>c.taken>=MAX_SEATS)?"全部满班":"开放报名 · 小班制"}
          </span>}
        </div>
        {warning&&<Notice>{warning}<button className="link" onClick={()=>void refresh()}>刷新</button></Notice>}
        {!listed.length?<Pending pick={pick} contact={data.studio.contact} subject={subject} hasTeacher={data.faculty.some(p=>p.subject===subject)}/>:<>
        <div className="section-head"><div className="filters">
          {grades.length>1?<div className="tabs" role="group" aria-label="筛选年级">{["全部",...grades].map(g=>
            <button key={g} aria-pressed={cleanGrade===g} onClick={()=>{setGrade(g);setDay("")}}>{g==="全部"?"全部年级":g}</button>)}</div>:<h2>{subject}班级</h2>}
        </div>
        <div className="segmented"><button aria-pressed={view==="cards"} onClick={()=>setView("cards")}><LayoutGrid size={17}/>班级</button>
          <button aria-pressed={view==="timetable"} onClick={()=>setView("timetable")}><List size={18}/>课表</button></div>
        </div>
        {view==="timetable"&&days.length>0&&<div className="day-picker"><Drop value={pickDay} label="筛选上课日期" change={setDay}><option value="">全部日期</option>{days.map(d=><option value={d} key={d}>{dateLabel(d,true)}</option>)}</Drop></div>}
        {view==="cards"?
          <div className={"course-grid"+(science?" science-grid":"")}>{filtered.map(c=>{
            const label=courseLabel(c.name);
            const period=Number(c.start.slice(0,2))<12?"上午班":Number(c.start.slice(0,2))>=18?"晚间班":"下午班";
            return <article className={"course tone-"+art(c)} key={c.id}>
              <button className="course-top" onClick={()=>open(c,false)} aria-label={"查看"+c.name+"的课程安排"}>
                <div><h3>{label.title}</h3><span className="subject-label">{label.level||period}{c.lessons.length>0&&<> · {c.lessons.length} 讲</>}</span></div>
                <Artwork course={c}/>
              </button>
              <div className="course-body">
                <p className="time"><Clock3 size={18}/>{hours(c)}{irregular(c)&&<small>常规</small>}</p>
                <p className="date"><CalendarDays size={17}/>{dateRange(c)}</p>
                <div className="seat-line"><ClassType/>{c.price!==null&&<span className="fee">{campRate(c)?priceText(PER_LESSON)+" / 次":priceText(c.price)}</span>}</div>
                {courseActions(c)}
              </div>
            </article>
          })}
          {science&&<aside className={"science-notes tone-"+art(science)}>
            <div className="science-heading"><strong><BookOpen size={19}/>{science.grade}{subject}</strong>
              {instructor&&<a href="#faculty" onClick={()=>resetFaculty(n=>n+1)}>{instructor.name}授课<ChevronRight size={17}/></a>}
            </div>
            <p>{science.intro}</p>
            <CampSummary course={science}/>
            {rate&&<div className="science-total">每讲 2 小时 · 共 {science.lessons.length} 讲 <strong>合计 {priceText(science.price)}</strong></div>}
          </aside>}
          </div>:
          <div className="timetable">
            <div className="tt-row tt-head"><span>上课时段</span><span>班级</span><span>{pickDay?"本讲内容":"上课日期"}</span><span>班型</span><span>选课</span></div>
            {rows.map(({c,lesson},i)=><div className={"tt-row tone-"+art(c)} key={c.id+i}>
              <span className="tt-time">{hours(c,lesson)}</span><button className="tt-name" onClick={()=>open(c,false)}><Artwork course={c}/><span>{courseLabel(c.name).title}{courseLabel(c.name).level&&<em>{courseLabel(c.name).level}</em>}</span></button>
              <span className={lesson?"tt-day":"tt-day tt-dates"}>{lesson?lesson.title||"内容待公布":dateRange(c)}{!lesson&&irregular(c)&&" · 部分时段有调整"}</span>
              <ClassType/>{courseActions(c)}
            </div>)}
          </div>}
        </>}
      </section>
      {days.length>0&&<ClassCalendar key={subject+cleanGrade} courses={filtered} all={listed} grade={cleanGrade}
        subject={subject} clearGrade={()=>{setGrade("全部");setDay("")}} open={c=>open(c,false)} now={data.now} studio={data.studio}/>}
      <Faculty faculty={data.faculty} key={subject+facultyKey} subject={subject} pick={pick} hasClass={s=>courses.some(c=>c.subject===s)}/>
      <section className="wrap guide" id="guide"><div className="heading"><h2>报名须知</h2></div>
        {listed.length>0&&<FeeInfo studio={data.studio} course={rate}/>}
        <div className="guide-rows">
          {noticeItems.map(([q,a],i)=>{const Icon=[...(isCamp||isScience?[CalendarDays]:[]),BadgeCheck,...(gift?[Gift]:[]),BookOpen,ContactRound][i];return <details key={q}><summary><Icon size={20}/>{q}<ChevronDown size={19}/></summary><p>{a}</p></details>})}
        </div>
        {!preview&&!data.studio.contact&&<p className="contact"><ContactRound size={20}/>联系方式待公布</p>}
      </section>
    </main>
    <footer className="wrap page-end"><span>{STUDIO}</span><a href="/admin"><GraduationCap size={17}/>老师管理</a>
      {data.hosting==="shanghai"&&<Filing/>}
    </footer>
    {gift&&offer&&<Sheet title="数学早鸟赠课" close={()=>setOffer(false)} footer={<button className="primary" onClick={()=>{setOffer(false);document.querySelector("#classes")?.scrollIntoView()}}>选择班级</button>}>
      <div className="gift-intro"><img src="/gift.webp" alt="" width="98" height="98"/><b>赠送 1 次价值 250 元的正课</b></div>
      <p className="readable">活动截至 <b>{OFFER_DATE}</b>。请在截止时间内完成报名并缴费。戴老师核对实际到账时间后，可在“我的报名”中查看赠课资格。</p>
      <p className="muted">仅锁定名额还不能获得赠课。{preview?"当前为课表示例，体验报名不会占用正式名额。":"请联系戴老师确认实缴金额和缴费方式。"}</p>
      {!preview&&<TeacherContact contact={data.studio.contact}/>}
    </Sheet>}
    {poster&&<PosterView course={poster} close={()=>setPoster(null)}/>}
    {selected&&<Enrollment course={selected} catalog={data} begin={signing} demo={demo} updateDemo={updateDemo} refresh={refresh} close={()=>select(null)} showMine={()=>{select(null);setMine(true)}}/>}
    {mine&&<MyBookings catalog={data} demo={demo} updateDemo={updateDemo} refresh={refresh} close={()=>setMine(false)}/>}
  </>
}
