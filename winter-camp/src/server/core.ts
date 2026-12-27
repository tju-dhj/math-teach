import { db, isTeacher, storage, type SqlStatement, type RunResult } from "./storage";
import { indexTag, seal, reveal } from "./privacy";
import { hosting } from "./site";
import { z } from "zod";
import { initialInstructor, MAX_PORTRAIT, type Instructor } from "@/lib/faculty";
import { bundledPosters, isBundledPoster, courseOrder, defaultStudio, endOfCourse, maskName, maskPhone, MAX_POSTER_BYTES, samples, SUBJECTS, validDate } from "@/lib/winter";
import type { Booking, Catalog, Course, Dashboard, Proof, Slip, Studio } from "@/lib/winter";

export class ClientError extends Error {
  constructor(message:string,public status=400){ super(message); }
}
const bad = (m:string,status=400):never=>{ throw new ClientError(m,status); };
export async function teacher() {
  return {signedIn:isTeacher(), allowed:isTeacher()};
}
async function authorize() {
  if (!(await teacher()).allowed) bad("仅工作室管理员可以操作。",403);
}
async function digest(value:string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
}

const code = z.string().regex(/^[A-F0-9]{16}$/);
const mobile = z.string().trim().regex(/^1[3-9]\d{9}$/);
const key = z.string().regex(/^[a-f0-9]{64}$/);
const revision = z.number().int().nonnegative();
const id = z.string().regex(/^[a-zA-Z0-9-]{1,64}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const line = (max:number) => z.string().trim().min(1).max(max).regex(/^[^\u0000-\u001F\u007F]+$/);
const lesson = z.object({ date:z.string().refine(v=>v===""||validDate(v)), title:z.string().trim().max(80),
  note:z.string().trim().max(160).optional(), start:time.optional(), end:time.optional() });
const posterId = z.union([z.enum(bundledPosters),z.string().uuid()]);
const courseInput = z.object({id, poster:posterId.nullish(), name:line(42), grade:line(16), subject:z.enum(SUBJECTS),start:time,end:time,
  lessons:z.array(lesson).max(64),intro:z.string().trim().max(1600), location:z.string().trim().max(180),
  price:z.number().int().nonnegative().max(100000000).nullable(),visible:z.boolean(),revision});
const studioInput = z.object({mode:z.enum(["preview","paused","live"]),payment:z.string().trim().max(700),contact:z.string().trim().max(180),revision});
const proof = z.union([z.object({key}),z.object({code,mobile})]);
const requestSeat = z.object({courseId:id, revision, studioRevision:revision, student:line(24), mobile, key, consent:z.literal(true)});
const bookingEdit = z.object({code,revision,op:z.enum(["paid","unpaid","cancel","delete"]),paid:z.number().int().nonnegative().nullish()});

type CourseRow = Omit<Course,"lessons"|"visible"> & { lessons:string;visible:number };
function decode(row: CourseRow):Course {
  return {...row,lessons:JSON.parse(row.lessons),visible:Boolean(row.visible)};
}
const courseSelect = "SELECT c.*,(SELECT COUNT(*) FROM bookings b WHERE b.course_id=c.id AND b.cancelled IS NULL) AS taken FROM courses c";
const bookingSelect = "SELECT code,student,mobile,course_id AS courseId,created,paid,cancelled,fee,revision FROM bookings";
async function studio() {
  const settings=await db().prepare("SELECT mode,payment,contact,revision FROM studio WHERE id=1").first<Studio>();
  if(!settings)throw new Error("未初始化招生设置");
  return settings;
}
async function single(courseId:string) {
  const row = await db().prepare(courseSelect+" WHERE c.id=?").bind(courseId).first<CourseRow>();
  if(!row) return bad("该班级已调整，请刷新课表。",409);
  return decode(row);
}
export async function catalog():Promise<Catalog> {
  const s = await studio();
  if(s.mode==="live" && process.env.ALLOW_ENROLLMENT!=="1")s.mode="paused";
  if (s.mode==="preview") {
    return {studio:{...defaultStudio,revision:s.revision},courses:samples,faculty:faculty(),now:Date.now(),hosting};
  }
  const rows = await db().prepare(courseSelect+" WHERE c.visible=1").all<CourseRow>();
  return {studio:s,courses:rows.results.map(decode).sort(courseOrder),faculty:faculty(),now:Date.now(),hosting};
}
async function dashboard():Promise<Dashboard> {
  const result = await db().batch([
    db().prepare("SELECT mode,payment,contact,revision FROM studio WHERE id=1"),
    db().prepare(courseSelect),
    db().prepare(bookingSelect+" ORDER BY created DESC,code")
  ]);
  const courses=(result[1].results as unknown as CourseRow[]).map(decode);
  // Unsaved examples exist only in the editor and the no-data preview.
  const draft=samples.filter(s=>!courses.some(c=>c.id===s.id));
  return {studio:(result[0].results[0] as Studio|undefined)??defaultStudio, courses:courses.concat(draft).sort(courseOrder),
    bookings:(result[2].results as unknown as Booking[]).map(reveal), faculty:faculty(true), now:Date.now(),hosting};
}
async function saveStudio(input:unknown) {
  const s=studioInput.parse(input);
  if(s.mode==="live" && process.env.ALLOW_ENROLLMENT!=="1")bad("请先在正式地址完成名额核对再开放报名。",409);
  if(s.mode==="live" && !(await db().prepare("SELECT 1 FROM courses WHERE visible=1 LIMIT 1").first())) {
    bad("请先保存至少一个勾选了“展示这个班级”的班级。");
  }
  if(s.mode==="preview" && await db().prepare("SELECT 1 FROM bookings WHERE cancelled IS NULL LIMIT 1").first()) {
    bad("已有正式报名，请用暂停报名保留家长查询入口。");
  }
  const update = s.revision===0 ?
    db().prepare("INSERT OR IGNORE INTO studio (id,mode,payment,contact,revision) VALUES(1,?,?,?,1)").bind(s.mode,s.payment,s.contact) :
    db().prepare("UPDATE studio SET mode=?,payment=?,contact=?,revision=revision+1 WHERE id=1 AND revision=? AND (? != 'preview' OR NOT EXISTS (SELECT 1 FROM bookings WHERE cancelled IS NULL))").bind(s.mode,s.payment,s.contact,s.revision,s.mode);
  changed(await update.run());
}
function changed(result:RunResult) {
  if(result.meta.changes!==1) bad("数据已更新，请刷新后重新操作。",409);
}
function contentType(bytes:Uint8Array){
  if(bytes.length<20) return "";
  const is=(prefix:number[],offset=0)=>prefix.every((b,i)=>bytes[i+offset]===b);
  if(is([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])&&is([73,72,68,82],12))return "image/png";
  if(is([0xff,0xd8,0xff]))return "image/jpeg";
  if(is([82,73,70,70])&&is([87,69,66,80,86,80,56],8))return "image/webp";
  return "";
}
// Only published profiles are ever included in a parent response, even for an administrator.
const profileInput=z.object({
  subject:z.enum(SUBJECTS), name:z.string().trim().max(28).regex(/^[^\u0000-\u001F\u007F]*$/),
  credential:z.string().trim().max(128),bio:z.string().trim().max(1500),
  visible:z.boolean(),revision,avatar:z.string().uuid().nullable()
});
function instructor(subject:Instructor["subject"]):Instructor{
  const row=db().prepare("SELECT value FROM metadata WHERE key=?").bind("faculty:"+subject).first<{value:string}>();
  return row?profileInput.parse(JSON.parse(row.value)):initialInstructor(subject);
}
function faculty(includeDrafts=false){
  return SUBJECTS.map(instructor).filter(p=>includeDrafts||p.visible);
}
async function saveInstructor(input:unknown,file?:File){
  const p=profileInput.parse(input);
  if(p.visible&&(!p.name||!p.bio))return bad("公开展示前请填写教师姓名和简介。");
  if(p.subject==="数学"&&(p.name!=="戴老师"||!p.visible))return bad("创始人戴老师的数学介绍需保留。");
  if(file&&(!file.size||file.size>MAX_PORTRAIT))return bad("请上传不超过 2 MB 的头像。",413);
  const bytes=file?await file.arrayBuffer():null;
  if(bytes&&(!file?.type||file.type!==contentType(new Uint8Array(bytes))))return bad("仅支持 PNG、JPG 和 WebP 头像。");
  const previous=instructor(p.subject);
  if(previous.revision!==p.revision||(p.avatar!==null&&p.avatar!==previous.avatar))
    return bad("教师资料已更新，请刷新后再编辑。",409);
  const next={...p,revision:p.revision+1,avatar:bytes?crypto.randomUUID():p.avatar};
  const commands:SqlStatement[]=[];
  if(bytes&&file)commands.push(db().prepare("INSERT INTO posters(id,mime,data) VALUES(?,?,?)").bind("portrait/"+next.avatar,file.type,Buffer.from(bytes)));
  commands.push(db().prepare("INSERT INTO metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .bind("faculty:"+p.subject,JSON.stringify(next)));
  if(previous.avatar&&previous.avatar!==next.avatar)commands.push(db().prepare("DELETE FROM posters WHERE id=?").bind("portrait/"+previous.avatar));
  db().batch(commands);
}
export function readPortrait(asset:string){
  const miss=()=>new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  if(!z.string().uuid().safeParse(asset).success||!faculty(isTeacher()).some(p=>p.avatar===asset))return miss();
  const img=storage.get("portrait/"+asset);
  if(!img)return miss();
  return new Response(img.body,{headers:{
    "Content-Type":img.httpMetadata.contentType,"Cache-Control":"private, no-store","Content-Security-Policy":"default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy":"same-origin"
  }});
}
async function uploadPoster(file:File) {
  if(!file.size||file.size>MAX_POSTER_BYTES) return bad("请上传 8 MB 以内的课程海报。",413);
  const bytes=await file.arrayBuffer();
  const type=contentType(new Uint8Array(bytes));
  if(!type||type!==file.type) return bad("仅支持 PNG、JPG 和 WebP 图片。");
  const id=crypto.randomUUID();
  await storage.put("posters/"+id,bytes,{httpMetadata:{contentType:type}});
  return id;
}
async function removeIfUnused(poster:string|null|undefined) {
  if(!poster||isBundledPoster(poster))return;
  try {
    if(!await db().prepare("SELECT 1 FROM courses WHERE poster=? LIMIT 1").bind(poster).first())
      await storage.delete("posters/"+poster);
  }catch{ console.error("Poster cleanup delayed"); }
}
export async function readPoster(asset:string) {
  const miss=()=>new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  if(!z.string().uuid().safeParse(asset).success)return miss();
  const live=await db().prepare("SELECT 1 FROM courses c JOIN studio s ON s.id=1 WHERE c.poster=? AND c.visible=1 AND s.mode IN ('live','paused') LIMIT 1").bind(asset).first();
  if(!live && !(await teacher()).allowed) return miss();
  const file=await storage.get("posters/"+asset);
  if(!file)return miss();
  return new Response(file.body,{headers:{
    "Content-Type":file.httpMetadata?.contentType||"application/octet-stream",
    "Content-Length":String(file.size),"Cache-Control":"private, no-store",
    "X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy":"same-origin"
  }});
}
async function saveCourse(input:unknown, file?:File) {
  const c=courseInput.parse(input);
  if (c.start>=c.end) bad("结束时间需要晚于开始时间。");
  let lastEnd="";
  for(const l of c.lessons) {
    if(!l.date&&!l.title) bad("每一讲请至少填写日期或主题。");
    const a=l.start||c.start, b=l.end||c.end;
    if(a>=b) bad("请检查每一讲的起止时间。");
    if(l.date && l.date+a<lastEnd)bad("请按日期排序并检查是否有时段重叠。");
    if(l.date)lastEnd=l.date+b;
  }
  const old=await db().prepare("SELECT poster FROM courses WHERE id=?").bind(c.id).first<{poster:string|null}>();
  const uploaded=file ? await uploadPoster(file) : null;
  const poster=uploaded||c.poster||null;
  try{
    if(poster && !uploaded && !isBundledPoster(poster) && !(await db().prepare("SELECT 1 FROM courses WHERE poster=? LIMIT 1").bind(poster).first()))
      return bad("原海报已移除，请重新选择图片。",409);
    const values=[c.name,c.grade,c.subject,c.start,c.end,JSON.stringify(c.lessons),c.intro,c.location,c.price,Number(c.visible),poster];
    const update=c.revision===0 ?
      db().prepare("INSERT OR IGNORE INTO courses (name,grade,subject,start,end,lessons,intro,location,price,visible,poster,id,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)").bind(...values,c.id) :
      db().prepare("UPDATE courses SET name=?,grade=?,subject=?,start=?,end=?,lessons=?,intro=?,location=?,price=?,visible=?,poster=?,revision=revision+1 WHERE id=? AND revision=?").bind(...values,c.id,c.revision);
    if(c.price!==null && c.revision>0){
      // Reservations made before the fee is announced receive the first published
      // fee. Later catalogue price changes do not rewrite previous offers.
      const fixFee=db().prepare("UPDATE bookings SET fee=?,revision=revision+1 WHERE course_id=? AND cancelled IS NULL AND fee IS NULL AND EXISTS(SELECT 1 FROM courses WHERE id=? AND revision=? AND price=?)")
        .bind(c.price,c.id,c.id,c.revision+1,c.price);
      const [saved]=await db().batch([update,fixFee]);changed(saved);
    }else changed(await update.run());
  }catch(e){await removeIfUnused(uploaded);throw e;}
  if(old?.poster!==poster)await removeIfUnused(old?.poster);
}
async function editBooking(input:unknown) {
  const b=bookingEdit.parse(input);
  const now=Date.now();
  let stmt:SqlStatement;
  if(b.op==="delete") {
    stmt=db().prepare("DELETE FROM bookings WHERE code=? AND revision=? AND cancelled IS NOT NULL").bind(b.code,b.revision);
  }else if(b.op==="paid"){
    if(!b.paid || b.paid>now) return bad("请选择实际到账时间，不能晚于当前时间。");
    const previous=await db().prepare("SELECT created FROM bookings WHERE code=?").bind(b.code).first<{created:number}>();
    if(!previous || b.paid<Math.floor(previous.created/60000)*60000) bad("到账时间不能早于报名时间。");
    stmt = db().prepare("UPDATE bookings SET paid=?,revision=revision+1 WHERE code=? AND revision=? AND cancelled IS NULL")
      .bind(b.paid,b.code,b.revision);
  }else if(b.op==="unpaid"){
    stmt=db().prepare("UPDATE bookings SET paid=NULL,revision=revision+1 WHERE code=? AND revision=? AND cancelled IS NULL AND paid IS NOT NULL").bind(b.code,b.revision);
  }else{
    stmt=db().prepare("UPDATE bookings SET cancelled=?,revision=revision+1 WHERE code=? AND revision=? AND cancelled IS NULL AND paid IS NULL").bind(now,b.code,b.revision);
  }
  changed(await stmt.run());
}

async function find(proof:Proof) {
  const stmt = "key" in proof ? db().prepare(bookingSelect+" WHERE key_hash=?").bind(await digest(proof.key)) :
    db().prepare(bookingSelect+" WHERE code=? AND mobile_tag=?").bind(proof.code,indexTag("mobile",proof.mobile));
  const row=await stmt.first<Booking>();
  return row ? reveal(row) : null;
}
async function masked(b:Booking):Promise<Slip> {
  return {...b,student:maskName(b.student),mobile:maskPhone(b.mobile),course:await single(b.courseId)};
}
async function retrieve(p:Proof, cancel=false) {
  const b=await find(p);
  if(!b) return bad("未找到匹配的报名，请核对报名编号和手机号。",404);
  if(cancel) {
    if(b.paid!==null) return bad("已缴费，请联系戴老师办理变更。",409);
    if(b.cancelled===null){
      const at=Date.now();
      const result=await db().prepare("UPDATE bookings SET cancelled=?,revision=revision+1 WHERE code=? AND revision=? AND cancelled IS NULL AND paid IS NULL").bind(at,b.code,b.revision).run();
      changed(result);
      b.cancelled=at;b.revision++;
    }
  }
  return masked(b);
}
async function reserve(input:unknown) {
  const r=requestSeat.parse(input);
  const clean=r.student.normalize("NFKC").trim().replace(/\s+/g," ");
  const canonical=clean.toLowerCase().replace(/[\s\u200B-\u200D\uFEFF]/g,"");
  if(!canonical || !/^[\p{L}\p{N} ·.\u00B7'-]+$/u.test(clean)) return bad("请填写学生姓名或昵称，可包含中英文、数字和间隔号。");
  const keyHash=await digest(r.key);
  const previous=await find({key:r.key});
  if(previous) return masked(previous);
  const course=await single(r.courseId);
  if(!course.visible || course.revision!==r.revision) return bad("班级安排已调整，请刷新并重新确认。",409);
  const now=Date.now();
  if(endOfCourse(course)<=now) return bad("本班课程已结束。",409);
  const receipt=crypto.randomUUID().replaceAll("-","").slice(-16).toUpperCase();
  // A single SQLite write selects one free slot and claims it. The studio and course
  // revisions are checked within this statement, so stale tabs cannot book after closure.
  const sql=`WITH slots(seat) AS (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12))
    INSERT OR IGNORE INTO bookings
      (code,key_hash,course_id,student,student_key,mobile,mobile_tag,created,fee,seat,revision)
    SELECT ?,?,c.id,?,?,?,?,?,c.price,slots.seat,1 FROM courses c CROSS JOIN slots
    WHERE c.id=? AND c.visible=1 AND c.revision=?
      AND EXISTS(SELECT 1 FROM studio WHERE id=1 AND mode='live' AND revision=?)
      AND NOT EXISTS(SELECT 1 FROM bookings b WHERE b.course_id=c.id AND b.seat=slots.seat AND b.cancelled IS NULL)
    ORDER BY slots.seat LIMIT 1`;
  const phoneTag=indexTag("mobile",r.mobile),nameTag=indexTag("student",canonical);
  await db().prepare(sql).bind(receipt,keyHash,seal(receipt,"student",clean),nameTag,
    seal(receipt,"mobile",r.mobile),phoneTag,now,r.courseId,r.revision,r.studioRevision).run();
  const result=await find({key:r.key});
  if(result) return masked(result);
  const duplicate=await db().prepare("SELECT 1 FROM bookings WHERE course_id=? AND student_key=? AND mobile_tag=? AND cancelled IS NULL").bind(r.courseId,nameTag,phoneTag).first();
  if(duplicate) return bad("这位同学已经报名该班，请在“我的报名”查询，或联系戴老师。",409);
  if((await single(r.courseId)).taken>=12) bad("该班 12 个名额已满，请选择其他班级。",409);
  return bad("当前无法锁定，报名状态或课程信息已更新，请刷新后查看。",409);
}
export async function handle(request:Request, body: Record<string,unknown>,file?:File) {
  if(body.action==="reserve" && process.env.ALLOW_ENROLLMENT!=="1")
    return bad("当前为校验环境，尚未开放锁位。",409);
  switch(body.action){
    case "reserve": return reserve(body);
    case "lookup":
    case "cancel": return retrieve(proof.parse(body.proof),body.action==="cancel");
    case "mine": {
      const keys=z.array(key).max(25).parse(body.keys);
      if(!keys.length)return [];
      const hashes=await Promise.all(keys.map(k=>digest(k)));
      const rows=await db().prepare(bookingSelect+" WHERE key_hash IN ("+keys.map(()=>"?").join(",")+") ORDER BY created DESC").bind(...hashes).all<Booking>();
      return await Promise.all(rows.results.map(b=>masked(reveal(b))));
    }
    case "dashboard": case "instructor": case "studio": case "course": case "booking": case "remove": {
      await authorize();
      if(body.action==="instructor") await saveInstructor(body.profile,file);
      if(body.action==="studio") await saveStudio(body.studio);
      if(body.action==="course") await saveCourse(body.course,file);
      if(body.action==="booking") await editBooking(body.booking);
      if(body.action==="remove") {
        const c=z.object({id,revision}).parse(body);
        const remove=(await single(c.id)).poster;
        changed(await db().prepare("DELETE FROM courses WHERE id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM bookings b WHERE b.course_id=courses.id)").bind(c.id,c.revision).run());
        await removeIfUnused(remove);
      }
      return dashboard();
    }
    default: return bad("未知操作。",400);
  }
}
