import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { endSession, grantSession, hasSession } from "./storage";
import { indexTag } from "./privacy";

const expected=process.env.ADMIN_SHA256||"";
if(!/^[a-f0-9]{64}$/i.test(expected))throw new Error("Missing teacher credential digest");
const secure=process.env.SITE_ORIGIN?.startsWith("https://");
const name=secure?"__Host-camp_session":"camp_session";
const lifetime=12*3600;
const digest=(id:string)=>indexTag("session",id+":"+expected);
function sessionId(cookie:string){
  const pair=cookie.split(";").map(s=>s.trim()).find(c=>c.startsWith(name+"="));
  const value=pair?.slice(name.length+1)||"";
  return /^[\w-]{43}$/.test(value)?value:"";
}
export function authenticated(cookie:string) {
  const id=sessionId(cookie);
  return !!id&&hasSession(digest(id));
}

// Store hashes in memory, never the parents' raw addresses.
const attempts=new Map<string,{expires:number;count:number}>();
export function tooMany(scope:string,ip:string,limit:number,period:number) {
  const key=indexTag(scope,ip);
  const now=Date.now();
  if(attempts.size>5000){
    for(const [k,v] of attempts)if(v.expires<now)attempts.delete(k);
    if(attempts.size>10000&&!attempts.has(key))return true;
  }
  let item=attempts.get(key);
  if(!item||item.expires<=now){item={expires:now+period,count:0};attempts.set(key,item);}
  return ++item.count>limit;
}
export const failure=(status:number,error:string)=>Response.json({error},{status});
export async function session(request:Request,ip:string){
  const body=await request.json().catch(()=>null);
  if(!body||typeof body!=="object")return failure(400,"请检查输入的口令。");
  const old=sessionId(request.headers.get("cookie")||"");
  const set=(id:string)=>Response.json({ok:true},{headers:{
    "Set-Cookie":name+"="+id+"; Path=/; Max-Age="+(id?lifetime:0)+"; HttpOnly; SameSite=Strict"+(secure?"; Secure":"")
  }});
  if(body.logout===true){if(old)endSession(digest(old));return set("");}
  if(tooMany("login",ip,10,10*60000))return failure(429,"登录尝试过多，请稍后再试。");
  if(typeof body.password!=="string"||body.password.length>128||
     !timingSafeEqual(createHash("sha256").update(body.password).digest(),Buffer.from(expected,"hex")))
    return failure(401,"管理口令不正确，请重新输入。");
  if(old)endSession(digest(old));
  const token=randomBytes(32).toString("base64url");
  grantSession(digest(token),Date.now()+lifetime*1000);
  return set(token);
}
