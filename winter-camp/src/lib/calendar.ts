import type { Course } from "./winter";

// Each meeting is a separate event. Beijing time is converted to UTC explicitly,
// independent of the computer which produces or imports the file.
const utc=(t:number)=>new Date(t).toISOString().slice(0,19).replace(/[-:]/g,"")+"Z";
const instant=(date:string,time:string)=>utc(Date.parse(date+"T"+time+":00+08:00"));
const clean=(s:string)=>s.replace(/\\/g,"\\\\").replace(/\r\n?|\n/g,"\\n").replace(/[,;]/g,"\\$&");
function fold(line:string) {
  let bytes=0, value="";
  const encoder = new TextEncoder();
  for(const ch of line){
    const size=encoder.encode(ch).byteLength;
    if(bytes+size>75){value+="\r\n ";bytes=1;}
    value+=ch;
    bytes+=size;
  }
  return value;
}
export function calendarFile(course:Course,now:number,contact="") {
  const stamp=utc(now);
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Mr Dai//Winter 2027//ZH","CALSCALE:GREGORIAN",
    "X-WR-CALNAME:"+clean(course.name+" · 2027 寒假"+course.subject+"思维冬令营")];
  for(const [i,l] of course.lessons.entries()){
    if(!l.date)throw new Error("缺少上课日期");
    const title=l.title||"课程内容待公布";
    lines.push("BEGIN:VEVENT","UID:2027-"+course.id+"-lesson-"+(i+1)+"@mrdai-math-camp",
      "DTSTAMP:"+stamp,"SEQUENCE:"+course.revision,
      "DTSTART:"+instant(l.date,l.start||course.start),"DTEND:"+instant(l.date,l.end||course.end),
      "SUMMARY:"+clean(course.name+" · 第"+(i+1)+"讲 "+title),
      "DESCRIPTION:"+clean(["Mr Dai 数理化思维培养工作室",contact?"联系戴老师　"+contact:"",l.note].filter(Boolean).join("\n")),
      ...(course.location?["LOCATION:"+clean(course.location)]:[]),"END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n")+"\r\n";
}
