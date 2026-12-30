import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { mkdtemp,rm } from "node:fs/promises";
import { join } from "node:path";
const origin="https://bm.hanlinxueshi.asia";
const random=()=>randomBytes(32).toString("hex");
const proof=random().slice(0,32)+".txt",data=random();
async function run(t,source) {
  const tmp=await mkdtemp(join(tmpdir(),"camp-origin-"));
  const net=createServer().listen(0,"127.0.0.1");await once(net,"listening");
  const port=net.address().port;net.close();await once(net,"close");
  const p=spawn(process.execPath,[source],{windowsHide:true,env:{
    ...process.env,RAILWAY_ENVIRONMENT_ID:"",NODE_ENV:"production",HOST_BIND:"127.0.0.1",PORT:String(port),
    DATA_DIR:tmp,ADMIN_SHA256:random(),DATA_KEY:random(),TRUST_LOCAL_PROXY:"1",SITE_ORIGIN:origin,
    WECHAT_SITE_PROOF:proof+":"+data
  },stdio:["ignore","pipe","inherit"]});
  t.after(async()=>{if(p.exitCode===null){p.kill();await once(p,"close")}await rm(tmp,{force:true,recursive:true,maxRetries:5})});
  await new Promise((resolve,reject)=>{p.stdout.on("data",line=>{if(/ready/.test(String(line)))resolve()});p.once("exit",()=>reject(Error("No listener")))});
  return (path,opts={})=>fetch("http://127.0.0.1:"+port+path,{redirect:"manual",...opts});
}
test("Shanghai pages disclose local storage, display ICP and reject old-origin forms",async t=>{
  const get=await run(t,"release/server.cjs");
  const catalog=await (await get("/api/winter")).json();assert.equal(catalog.hosting,"shanghai");
  for(const path of ["/","/admin"]){
    const page=await (await get(path)).text();
    assert.match(page,/苏ICP备2026107039号-1/);assert.ok(page.includes('href="https://beian.miit.gov.cn/"'));
    assert.doesNotMatch(page,/新加坡|railway\.app/i);
    if(path==="/")assert.match(page,/腾讯云上海服务器/);
  }
  for (const [query,subject] of [["physics","物理"],["chemistry","化学"],["other","数学"]]){
    const page=await (await get("/?subject="+query)).text();
    assert(page.includes("<title>2027 寒假"+subject+"思维冬令营报名"));
    assert(page.includes('"initialSubject":"'+subject+'"'));
    if(subject!=="数学")assert.doesNotMatch(page,/早鸟|赠课|赠 1 次/);
  }
  const post=(ip,from)=>get("/api/session",{method:"POST",headers:{"Content-Type":"application/json",Origin:from,"X-Real-IP":ip},body:"{}"});
  assert.equal((await post("192.0.2.1","https://other.invalid")).status,403);
  for(let i=0;i<10;i++)assert.equal((await post("192.0.2.1",origin)).status,401);
  assert.equal((await post("192.0.2.1",origin)).status,429);
  assert.equal((await post("192.0.2.2",origin)).status,401);
});
test("The public teacher PDF only links to the Shanghai enrollment page",async t=>{
  const get=await run(t,"release/server.cjs");
  const file=await get("/studio/mr-dai.pdf?download=1");
  assert.equal(file.status,200);
  const pdf=Buffer.from(await file.arrayBuffer()).toString("latin1");
  const links=[...pdf.matchAll(/\/URI\s*\(([^)]+)\)/g)].map(m=>m[1]);
  assert.deepEqual(links,[origin+"/"]);
  assert.doesNotMatch(pdf,/railway\.app/i);
});
test("Old QR keeps proofs and public links, never forwards posted data or arbitrary destinations",async t=>{
  const get=await run(t,"ops/legacy.cjs");
  assert.equal(await (await get("/"+proof)).text(),data);
  assert.equal((await (await get("/healthz")).json()).mode,"entry");
  for(const [path,out] of [["/","/"],["/admin","/admin"],["/?mobile=private","/"],["/api/calendar?course=math-7&mobile=test","/api/calendar?course=math-7"],["/courses/grade-8.png?download=1","/courses/grade-8.png?download=1"],["/not-a-course","/"]]){
    const r=await get(path);assert.equal(r.status,302);assert.equal(r.headers.get("location"),origin+out);
    assert.equal(r.headers.get("set-cookie"),null);
  }
  assert.equal((await get("//attacker.invalid")).status,400);
  for(const path of ["/api/winter","/api/session"]){
    const r=await get(path,{method:"POST",body:'{}'});assert.equal(r.status,409);assert.equal(r.headers.get('location'),null);
  }
});
