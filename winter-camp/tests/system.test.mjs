import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import camp from "../release/calendar-test.cjs";

test("Beijing deadline treats 23:59:59 as eligible, midnight as late",()=>{
  const midnight=Date.parse("2027-01-10T16:00:00.000Z");
  assert.equal(camp.GIFT_END,midnight);
  const b={created:midnight-5000,cancelled:null,paid:midnight-1};
  assert.equal(camp.eligible(b,"数学"),true);
  for (const subject of ["物理","化学",undefined]) {
    assert.equal(camp.eligible(b,subject),false);
    assert.equal(camp.offersGift(subject),false);
  }
  for(const field of [{paid:null},{paid:midnight},{created:midnight},{cancelled:midnight}]){
    assert.equal(camp.eligible({...b,...field},"数学"),false);
  }
});
const key=()=>randomBytes(32).toString("hex");
test("camp API on isolated temporary storage",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"mrdai-camp-test-"));
  const findPort=createServer();
  findPort.listen(0,"127.0.0.1");await once(findPort,"listening");
  const port=findPort.address().port;
  const origin="http://127.0.0.1:"+port;
  findPort.close();await once(findPort,"close");
  const password=key(),dataKey=key();
  let proc,err="";
  const proofFile=key().slice(0,32)+".txt",proofBody=key().slice(0,40);
  async function start(siteProof=""){
    proc=spawn(process.execPath,["release/server.cjs"],{windowsHide:true,env:{
      ...process.env,RAILWAY_ENVIRONMENT_ID:"",NODE_ENV:"production",SITE_ORIGIN:origin,
      WECHAT_SITE_PROOF:siteProof,
      HOST_BIND:"127.0.0.1",PORT:String(port),DATA_DIR:dir,DATA_KEY:dataKey,ALLOW_ENROLLMENT:"1",
      ADMIN_SHA256:createHash("sha256").update(password).digest("hex")
    },stdio:["ignore","pipe","pipe"]});
    proc.stderr.on("data",c=>{err+=String(c)});
    await new Promise((resolve,reject)=>{
      proc.stdout.on("data",b=>{if(String(b).includes("Camp ready"))resolve();});
      proc.once("exit",code=>reject(Error("Server exit "+code+" "+err)));
    });
  }
  async function stop(){
    if(proc && proc.exitCode===null&&proc.signalCode===null){
      const ended=once(proc,"exit");proc.kill();await ended;
    }
  }
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true,maxRetries:4})});
  await start(proofFile+":"+proofBody);
  const get=async(path="/api/winter")=>fetch(origin+path);
  const catalog=async()=>await (await get()).json();
  const post=async(body,cookie="",path="/api/winter",src=origin)=>{
    const r=await fetch(origin+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:src,Cookie:cookie},body:JSON.stringify(body)});
    return {status:r.status,body:await r.json(),cookie:r.headers.get("set-cookie")?.split(";")[0]};
  };
  const auth=async()=>await post({password},"","/api/session");
  assert.equal((await get("/healthz")).status,200);
  await t.test("WeChat verification serves only the configured root text without a redirect or trailing bytes",async()=>{
    const path="/"+proofFile;
    const r=await fetch(origin+path,{redirect:"error"});
    assert.equal(r.status,200);
    assert.match(r.headers.get("content-type"),/^text\/plain/);
    assert.match(r.headers.get("cache-control"),/no-store/);
    assert.equal(r.headers.get("set-cookie"),null);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from(proofBody));
    const head=await fetch(origin+path,{method:"HEAD",redirect:"error"});
    assert.equal(head.status,200);
    assert.equal(head.headers.get("content-length"),String(proofBody.length));
    assert.equal(await head.text(),"");
    assert.equal((await get("/other/"+proofFile)).status,404);
    assert.equal((await get("/"+key().slice(0,32)+".txt")).status,404);
    assert.equal((await post({},"",path)).status,405);
  });
  const root=await get("/");
  const html=await root.text();
  assert.equal(root.status,200,err);
  assert.match(html,/寒假数学思维冬令营/);
  assert.doesNotMatch(html,/chatgpt|jinshuju|jsjform|googleapis/i);
  assert(!html.includes(password)&&!html.includes(dataKey));
  const publicCopy=html.replace(/<[^>]*>/g,"");
  assert.match(publicCopy,/小班制/);
  assert.doesNotMatch(html,/每班限\s*\d|限\s*12\s*人|每班\s*12\s*人/);
  assert.doesNotMatch(publicCopy,/剩余\s*\d+\s*个名额/);
  assert.equal((await get("/admin")).status,200);
  const pub=await catalog();
  assert.equal(pub.studio.mode,"paused");
  assert.deepEqual(pub.courses.map(c=>[c.start,c.end]),[["08:20","10:20"],["10:30","12:30"],["13:00","15:00"],["15:20","17:20"]]);
  assert.equal(pub.courses.length,4);
  for(const c of pub.courses){
    assert.equal(c.taken,0);assert.equal(c.price,325000);assert.equal(c.lessons.length,13);
    const ics=await (await get("/api/calendar?course="+c.id)).text();
    assert.equal(ics.match(/BEGIN:VEVENT/g)?.length,13);assert.doesNotMatch(ics,/DTSTART:20270(127|217)/);
    const poster=await get("/courses/"+c.poster+".webp");assert.equal(poster.status,200);await poster.arrayBuffer();
  }
  const dash={action:"dashboard"};
  assert.equal((await post(dash)).status,403);
  assert.equal((await post({password:"wrong"},"","/api/session")).status,401);
  const login=await auth();
  assert.equal(login.status,200);assert(login.cookie);
  const teacher=login.cookie;
  assert.equal((await post(dash,teacher,"/api/winter","http://other.invalid")).status,403);
  await t.test("public posters and instructor resume are complete, same-origin downloads",async()=>{
    assert.doesNotMatch(html, /id="posters"|href="#posters"|class="poster-card"/);
    const actions=[...html.matchAll(/<div class="course-actions"[^>]*>(.*?)<\/div>/gs)];
    assert.equal(actions.length,pub.courses.length);
    for(const [,buttons] of actions){
      assert.deepEqual([...buttons.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(m=>m[1]),["课程详情","课程海报","暂停报名"]);
    }
    assert.match(html,/师资介绍/);assert.match(html,/工作室创始人/);
    assert.match(html,/化学/);assert.match(html,/物理/);
    assert.equal(new Set(pub.courses.map(c=>c.poster)).size,3);
    assert.match(html,/href="#calendar"/);
    assert.deepEqual([...html.matchAll(/<button[^>]*class="cal-day cal-lesson"[^>]*data-date="([\d-]+)"/g)].map(m=>m[1]), [...camp.winterDates]);
    assert.deepEqual([...html.matchAll(/class="cal-day cal-rest" data-date="([\d-]+)"/g)].map(m=>m[1]), ["2027-01-27","2027-02-17"]);
    for(const file of ["courses/grade-6.png","courses/grade-7.png","courses/grade-8.png","studio/calendar-2027.png","studio/flyer-2027.png","studio/mr-dai.pdf"]){
      const r=await get("/"+file+"?download=1");
      assert.equal(r.status,200);assert.match(r.headers.get("content-disposition"),/^attachment;.*filename\*=UTF-8/);
      const bytes=await readFile("public/"+file);
      assert.equal(r.headers.get("content-length"),String(bytes.length));
      assert(Buffer.from(await r.arrayBuffer()).equals(bytes));
      const h=await fetch(origin+"/"+file,{method:"HEAD"});
      assert.equal(h.status,200);assert.match(h.headers.get("content-disposition"),/^inline/);
      assert.equal(h.headers.get("content-length"),String(bytes.length));
    }
    for(const path of ["/studio/dai.webp","/studio/skyline.webp","/studio/skyline-mobile.webp","/studio/profile.webp","/studio/brush.woff2"]){
      const r=await get(path);assert.equal(r.status,200);assert((await r.arrayBuffer()).byteLength>5000);
    }
    assert.equal((await get("/studio/mr-dai-private.pdf")).status,404);
    assert.equal((await get("/courses/grade-9.png")).status,404);
  });
  await t.test("subject profiles, drafts, portraits, publishing and revision control",async()=>{
    const all=(await post(dash,teacher)).body.faculty;
    assert.deepEqual(all.map(p=>p.subject),["数学","物理","化学"]);
    assert.deepEqual(pub.faculty.map(p=>p.name),["戴老师"]);
    const save=profile=>({action:"instructor",profile});
    assert.equal((await post(save({...all[0],visible:false}),teacher)).status,400);
    assert.equal((await post(save({...all[1],visible:true}),teacher)).status,400);
    const draft={...all[1],name:"教师草稿",credential:"测试资质",bio:"未发布的个人介绍"};
    assert.equal((await post(save(draft))).status,403);
    const data=await readFile("public/studio/mark.webp");
    async function upload(bytes,cookie=teacher) {
      const f=new FormData(); f.set("payload",JSON.stringify(save(draft)));
      f.set("poster",new Blob([bytes],{type:"image/webp"}),"demo.webp");
      return fetch(origin+"/api/winter",{method:"POST",body:f,headers:{Origin:origin,Cookie:cookie}});
    }
    assert.equal((await upload(data,"")).status,403);
    assert.equal((await upload(Buffer.from("<div>invalid image type</div>"))).status,400);
    const added=await upload(data);
    assert.equal(added.status,200);
    const info=(await added.json()).faculty[1],path="/api/portrait/"+info.avatar;
    assert(info.avatar);assert.equal(info.revision,1);
    assert.equal((await get(path)).status,404);
    assert.equal((await fetch(origin+path,{headers:{Cookie:teacher}})).status,200);
    assert(!(await (await get("/")).text()).includes(draft.name));
    assert.equal((await post(save(draft),teacher)).status,409);
    assert.equal((await post(save({...info,avatar:crypto.randomUUID()}),teacher)).status,409);
    const publish=await post(save({...info,name:"测试物理老师",visible:true}),teacher);
    assert.equal(publish.status,200);
    const visible=publish.body.faculty[1];
    assert.equal((await catalog()).faculty[1].name,visible.name);
    assert.equal((await catalog()).courses.length,4);
    assert(Buffer.from(await (await get(path)).arrayBuffer()).equals(data));
    assert.equal((await get("/api/poster/"+info.avatar)).status,404);
    const hidden=await post(save({...visible,visible:false}),teacher);
    assert.equal(hidden.status,200);assert.equal((await get(path)).status,404);
    const remove=await post(save({...hidden.body.faculty[1],avatar:null}),teacher);
    assert.equal(remove.status,200);
    assert.equal((await fetch(origin+path,{headers:{Cookie:teacher}})).status,404);
    assert.equal((await catalog()).studio.revision,1);
  });
  const setMode=async(mode,revision)=>post({action:"studio",studio:{...pub.studio,mode,revision}},teacher);
  const student=(n,i=0,rev=2)=>({action:"reserve",student:"测试学员"+n,mobile:"139"+String(n).padStart(8,"0"),key:key(),courseId:pub.courses[i].id,revision:1,studioRevision:rev,consent:true});
  assert.equal((await post(student(20,0,1))).status,409);
  const opened=await setMode("live",1);
  assert.equal(opened.body.studio.mode,"live");assert.equal(opened.body.studio.revision,2);
  assert.equal((await setMode("paused",1)).status,409);
  assert.equal((await post({...student(0),consent:false})).status,400);
  assert.equal((await post({...student(0),mobile:"123"})).status,400);
  const first=student(1);
  const retry=await Promise.all([post(first),post(first)]);
  assert.equal(retry[0].status,200,err+" "+JSON.stringify(retry[0].body));
  assert.equal(retry[0].body.code,retry[1].body.code);
  const code=retry[0].body.code;
  assert(!JSON.stringify(retry[0].body).includes(first.mobile));
  assert(!JSON.stringify(retry[0].body).includes(first.student));
  assert.equal((await post({...first,key:key(),student:" 测试 学员1 "})).status,409);
  const proof={code,mobile:first.mobile};
  assert.equal((await post({action:"lookup",proof})).body.code,code);
  assert.equal((await post({action:"lookup",proof:{code,mobile:student(2).mobile}})).status,404);
  assert.equal((await post({action:"mine",keys:[first.key]})).body.length,1);
  const results=await Promise.all(Array.from({length:20},(_,i)=>post(student(i+2))));
  assert.equal(results.filter(r=>r.status===200).length,11);
  assert.equal(results.filter(r=>r.status===409&&r.body.error.includes("已满")).length,9);
  assert.deepEqual((await catalog()).courses.map(c=>c.taken),[12,0,0,0]);
  assert(results.filter(r=>r.status===409).every(r=>!r.body.error.includes("12")));
  const fullPage=(await (await get("/")).text()).replace(/<[^>]*>/g,"");
  assert.match(fullPage,/已满班/);
  assert.doesNotMatch(fullPage,/剩余\s*\d+\s*个名额/);
  const now=await post(dash,teacher);
  assert.equal(now.body.bookings.length,12);
  assert(now.body.bookings.some(b=>b.code===code&&b.student===first.student&&b.mobile===first.mobile));
  const sql=new DatabaseSync(join(dir,"camp.sqlite"),{readOnly:true});
  const stored=sql.prepare("SELECT * FROM bookings WHERE code=?").get(code);
  assert(!JSON.stringify(stored).includes(first.student));assert(!JSON.stringify(stored).includes(first.mobile));
  sql.close();
  const paid=await post({action:"booking",booking:{code,op:"paid",revision:1,paid:Date.now()}},teacher);
  assert.equal(paid.status,200);
  assert.equal((await post({action:"cancel",proof})).status,409);
  const other=results.find(x=>x.status===200).body;
  const otherMobile=now.body.bookings.find(x=>x.code===other.code).mobile;
  assert.equal((await post({action:"cancel",proof:{code:other.code,mobile:otherMobile}})).status,200);
  assert.equal((await catalog()).courses[0].taken,11);
  assert.equal((await post(student(25))).status,200);
  assert.equal((await post(student(25,2))).status,200);
  assert.equal((await post(student(26,3))).status,200);
  assert.equal((await setMode("paused",2)).status,200);
  assert.equal((await post(student(27,1))).status,409);
  assert.equal((await post({logout:true},teacher,"/api/session")).status,200);
  assert.equal((await post(dash,teacher)).status,403);
  await stop();await start();
  assert.equal((await get("/"+proofFile)).status,404);
  const saved=await catalog();
  assert.equal(saved.faculty.length,1);assert.equal(saved.faculty[0].name,"戴老师");
  assert.equal(saved.studio.mode,"paused");assert.deepEqual(saved.courses.map(c=>c.taken),[12,0,1,1]);
  assert((await post({action:"lookup",proof})).body.paid);
  assert.equal((await post(dash,(await auth()).cookie)).body.bookings.length,15);
});
