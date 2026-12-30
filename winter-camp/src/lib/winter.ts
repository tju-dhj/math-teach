export const MAX_SEATS = 12;
export const GIFT_END = Date.parse("2027-01-11T00:00:00+08:00");
export const OFFER_DATE = "2027 年 1 月 10 日 23:59（北京时间）";
export const CAMP_CONTACT = "微信号 A18501687786";
export const CAMP_POLICY = "课程费用多退少补，往期学员课时费顺延。\n原则上不鼓励请假。因特殊情况请假，课时费顺延。\n请联系戴老师确认实缴金额和缴费方式。";
export const PER_LESSON = 25000; // 金额以分存储
export const STUDIO = "Mr Dai 数理化思维培养工作室";
export const SUBJECTS = ["数学", "物理", "化学"] as const;
export type Subject = typeof SUBJECTS[number];
export type Mode = "preview" | "live" | "paused";
export type Lesson = { date: string; title: string; note?: string; start?: string; end?: string };
export type Course = {
  id: string; name: string; grade: string; subject: Subject; start: string; end: string;
  lessons: Lesson[]; intro: string; location: string; price: number | null;
  visible: boolean; revision: number; taken: number; poster: string | null;
};
export type Studio = { mode: Mode; payment: string; contact: string; revision: number };
export type Hosting = "shanghai" | "singapore" | "local";
export const hostingLabel: Record<Hosting,string> = {
  shanghai:"腾讯云上海服务器", singapore:"Railway 新加坡服务器", local:"本地测试服务器"
};
export type Catalog = { studio: Studio; courses: Course[]; faculty: import("./faculty").Instructor[]; now: number; hosting: Hosting };
export type Booking = {
  code: string; student: string; mobile: string; courseId: string; fee: number | null;
  created: number; cancelled: number | null; paid: number | null; revision: number;
};
export type Slip = Booking & { course: Course; demo?: boolean };
export type Dashboard = Catalog & { bookings: Booking[] };
export type Proof = { key: string } | { code: string; mobile: string };
export const defaultStudio: Studio = {mode:"preview",payment:"",contact:"",revision:0};
export const emptyCourse: Course = {
  id:"", name:"", grade:"", subject:"数学", start:"08:20", end:"10:20", location:"",
  price:null, poster:null, visible:false, revision:0, taken:0, lessons:[], intro:""
};
// 来自工作室 2027 年六、七、八年级的正式海报。每行对应一讲，不含休息日。
export const winterDates = [
  "2027-01-23", "2027-01-24", "2027-01-25", "2027-01-26", "2027-01-28", "2027-01-29", "2027-01-30", "2027-01-31",
  "2027-02-14", "2027-02-15", "2027-02-16", "2027-02-18", "2027-02-19"
] as const;
export const scienceDates = [...winterDates.slice(0,7), ...winterDates.slice(-3)];
export function hasScienceDates(c:Course) {
  return (c.subject==="物理" || c.subject==="化学") && c.lessons.length===scienceDates.length &&
    c.lessons.every((l,i)=>l.date===scienceDates[i]);
}
export function subjectFromLink(key:string|null):Subject {
  return key==="physics"?"物理":key==="chemistry"?"化学":"数学";
}
export const subjectLinks:Record<Subject,string>={"数学":"","物理":"physics","化学":"chemistry"};
export function pageTitle(subject:Subject) {
  return "2027 寒假"+subject+"思维冬令营报名 · "+STUDIO;
}
export const bundledPosters = ["grade-6","grade-7","grade-8"] as const;
export function isBundledPoster(id:string) { return bundledPosters.some(p=>p===id); }
export function hasWinterDates(c: Course) {
  return c.lessons.length===winterDates.length && c.lessons.every((l,i)=>l.date===winterDates[i]);
}
export function courseLabel(name:string) {
  const parts=name.match(/^(八年级数学 [12] 班) · (精英班|强化班)$/);
  return parts ? {title:parts[1],level:parts[2]} : {title:name,level:""};
}
const topics = {
  6: [
    "比、比例及其性质",
    "百分数",
    "圆的周长与弧长",
    "圆与扇形的面积",
    "圆柱及其侧面展开图",
    "圆锥及其侧面展开图",
    "随机现象及其结果的可能性",
    "数据的收集、整理与表达",
    "百分数的统计意义",
    "二元一次方程组的概念和解法",
    "二元一次方程组的应用",
    "二元一次方程组及章节复习",
    "冬令营综合复习暨结业仪式"
  ],
  7: [
    "相交线与平行线",
    "平行线的判定定理",
    "平行线的性质定理",
    "命题与证明",
    "三角形的有关概念",
    "三角形的内角和",
    "全等三角形及其性质",
    "三角形全等的判定（第1课时）",
    "三角形全等的判定（第2课时）",
    "等腰三角形的性质",
    "等腰三角形的判定",
    "一元一次不等式组及几何专题复习强化",
    "冬令营综合复习暨结业仪式"
  ],
  8: [
    "平面直角坐标系、两点间的距离公式",
    "平面直角坐标系中的平移与轴对称",
    "变量与函数、正比例函数",
    "一次函数（概念和图像）",
    "一次函数的应用",
    "反比例函数的概念",
    "反比例函数的图像与性质",
    "反比例函数的应用",
    "多边形与平行四边形",
    "矩形、菱形与正方形",
    "三角形的中位线与重心",
    "函数与图形专题复习",
    "冬令营综合复习暨结业仪式"
  ]
};
const descriptions = {
  6:"从比、比例和百分数出发，学习圆与扇形、圆柱与圆锥，再用数据描述随机现象。年后学习百分数的统计意义和二元一次方程组的解法与应用。",
  7:"从相交线与平行线入手，学习命题与证明、三角形内角和与全等判定。年后继续学习全等判定和等腰三角形，并复习一元一次不等式组与几何专题。",
  8:"年前从平面直角坐标系学到正比例函数、一次函数和反比例函数。年后学习平行四边形、矩形、菱形、正方形以及三角形的中位线与重心，最后复习函数与图形。"
};
function mathClass(id:string,name:string,start:string,end:string,grade:6|7|8):Course {
  return {...emptyCourse,id,name,start,end,grade:["六年级","七年级","八年级"][grade-6],
    price:PER_LESSON*winterDates.length,poster:"grade-"+grade,lessons:winterDates.map((date,i)=>({date,title:topics[grade][i]})),
    intro:descriptions[grade]+"\n戴老师授课，推荐练习《一课一练》（基础版）。"};
}
export const samples: Course[] = [
  mathClass("math-6", "六年级数学", "08:20", "10:20", 6),
  mathClass("math-7", "七年级数学", "10:30", "12:30", 7),
  mathClass("math-8a", "八年级数学 1 班 · 精英班", "13:00", "15:00", 8),
  mathClass("math-8b", "八年级数学 2 班 · 强化班", "15:20", "17:20", 8)
];
export const MAX_POSTER_BYTES = 8*1024*1024;
export function posterURL(id:string) { return isBundledPoster(id) ? "/courses/"+id+".webp?v=small-class-2027" : "/api/poster/"+encodeURIComponent(id); }
export function posterFull(id:string){return isBundledPoster(id)?"/courses/"+id+".png?v=small-class-2027":posterURL(id)}
export function downloadImage(url:string){return url+(url.includes("?")?"&":"?")+"download=1"}
// A booking cannot qualify without a known maths course, including in reports and exports.
export function offersGift(subject:Subject|undefined) {
  return subject==="数学";
}
export function eligible(b: Pick<Booking,"created"|"paid"|"cancelled">, subject:Subject|undefined) {
  return offersGift(subject) && b.cancelled === null && b.paid !== null && b.created < GIFT_END && b.paid < GIFT_END;
}
export function statusLabel(b: Booking) {
  return b.cancelled !== null ? "已取消" : b.paid !== null ? "已缴费" : "已锁定";
}
export function cnInput(time: number) {
  return new Date(time + 8*3600000).toISOString().slice(0,16);
}
export function stamp(time: number) { return cnInput(time).replace("T", " "); }
export function dateLabel(iso: string, day=false) {
  const d = new Date(iso+"T00:00:00Z");
  return (d.getUTCMonth()+1) + "月" + d.getUTCDate() + "日" + (day ? " 周"+"日一二三四五六"[d.getUTCDay()] : "");
}
export function dateRange(c: Course) {
  if (!c.lessons.length || c.lessons.some(l=>!l.date)) return "上课日期待公布";
  const first=c.lessons[0].date, last=c.lessons[c.lessons.length-1].date;
  return first===last ? dateLabel(first,true) : dateLabel(first)+" – "+dateLabel(last);
}
export function hours(c: Course, l?: Lesson) { return (l?.start || c.start)+" – "+(l?.end || c.end); }
export function irregular(c: Course) { return c.lessons.some(l=>hours(c,l)!==hours(c)); }
export function twoHourLessons(c:Course) {
  return !irregular(c)&&Date.parse("2027-01-01T"+c.end+":00Z")-Date.parse("2027-01-01T"+c.start+":00Z")===7200000;
}
export function campRate(c:Course,fee=c.price){
  return (c.lessons.length===winterDates.length || hasScienceDates(c)) && twoHourLessons(c) && fee===PER_LESSON*c.lessons.length;
}
export function wechatId(contact:string){
  return contact.trim().match(/^(?:微信号?|VX|WeChat)\s*[：:]?\s*([a-zA-Z][a-zA-Z0-9_-]{5,19})$/i)?.[1]||"";
}
export function priceText(n:number|null) { return n===null ? "学费待公布" : n===0 ? "免费" : "¥"+(n/100).toLocaleString("zh-CN",{maximumFractionDigits:2}); }
export function courseOrder(a: Course,b: Course) {
  return (a.lessons[0]?.date || "9999").localeCompare(b.lessons[0]?.date || "9999") ||
    a.start.localeCompare(b.start) || a.name.localeCompare(b.name, "zh-CN",{numeric:true});
}
export function art(c:Course) {
  if (c.subject==="物理") return 4;
  if (c.subject==="化学") return 5;
  const ref=samples.findIndex(s=>s.id===c.id);
  if(ref>=0) return ref;
  if(c.grade==="六年级") return 0;
  if(c.grade==="七年级") return 1;
  if(c.grade==="八年级") return /2|二/.test(c.name) ? 3 : 2;
  return Array.from(c.name).reduce((a,s)=>a+s.charCodeAt(0),0)%4;
}
export function formatCode(value:string) { return value.toUpperCase().replace(/[^A-Z0-9]/g,"").match(/.{1,4}/g)?.join("-") || ""; }
export function normalCode(value:string) { return value.trim().toUpperCase().replace(/[\s-]/g,""); }
export function maskPhone(value:string) { return value.slice(0,3)+"****"+value.slice(-4); }
export function maskName(value:string) { return Array.from(value)[0]+"**"; }
export function validDate(iso:string) {
  if(!/^20\d\d-\d\d-\d\d$/.test(iso))return false;
  const d=new Date(iso+"T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===iso;
}
export function endOfCourse(c:Course) {
  const l=c.lessons.at(-1);
  return l?.date ? Date.parse(l.date+"T"+(l.end||c.end)+":00+08:00") : Infinity;
}
export function publicError(message:unknown) { return message instanceof Error ? message.message : "操作未完成，请重试。"; }
