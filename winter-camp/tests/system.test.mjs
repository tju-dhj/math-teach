import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import camp from "../release/calendar-test.cjs";

test("Beijing deadline treats 23:59:59 as eligible, midnight as late",()=>{
  const midnight=Date.parse("2027-01-10T16:00:00.000Z");
  assert.equal(camp.GIFT_END,midnight);
  const b={created:midnight-5000,cancelled:null,paid:midnight-1};
  assert.equal(camp.eligible(b),true);
  for(const field of [{paid:null},{paid:midnight},{created:midnight},{cancelled:midnight}]){
    assert.equal(camp.eligible({...b,...field}),false);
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
  async function start(){
    proc=spawn(process.execPath,["release/server.cjs"],{windowsHide:true,env:{
      ...process.env,RAILWAY_ENVIRONMENT_ID:"",NODE_ENV:"production",SITE_ORIGIN:origin,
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
  await start();
  const get=async(path="/api/winter")=>fetch(origin+path);
  const catalog=async()=>await (await get()).json();
  const post=async(body,cookie="",path="/api/winter",src=origin)=>{
    const r=await fetch(origin+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:src,Cookie:cookie},body:JSON.stringify(body)});
    return {status:r.status,body:await r.json(),cookie:r.headers.get("set-cookie")?.split(";")[0]};
  };
  const auth=async()=>await post({password},"","/api/session");
  assert.equal((await get("/healthz")).status,200);
  const root=await get("/");
  const html=await root.text();
  assert.equal(root.status,200,err);
  assert.match(html,/寒假数学思维冬令营/);
  assert.doesNotMatch(html,/chatgpt|jinshuju|jsjform|googleapis/i);
  assert(!html.includes(password)&&!html.includes(dataKey));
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
  const saved=await catalog();
  assert.equal(saved.studio.mode,"paused");assert.deepEqual(saved.courses.map(c=>c.taken),[12,0,1,1]);
  assert((await post({action:"lookup",proof})).body.paid);
  assert.equal((await post(dash,(await auth()).cookie)).body.bookings.length,15);
});
