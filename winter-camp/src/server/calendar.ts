import { catalog } from "./core";
import { calendarFile } from "@/lib/calendar";


export async function calendar(request:Request){
  const id=new URL(request.url).searchParams.get("course");
  const data=await catalog();
  const c=data.courses.find(row=>row.id===id && row.visible);
  if(!c||!c.lessons.length||c.lessons.some(l=>!l.date)){
    return new Response("该班的日历暂不可用。",{status:404,headers:{"Cache-Control":"no-store"}});
  }
  const title=encodeURIComponent("2027寒假"+c.subject+"思维冬令营-"+c.name+".ics").replace(/'/g,"%27");
  return new Response(calendarFile(c,data.now,data.studio.contact),{headers:{
    "Content-Type":"text/calendar; charset=utf-8",
    "Content-Disposition":`attachment; filename="Mr-Dai-2027-${c.id}.ics"; filename*=UTF-8''${title}`,
    "X-Content-Type-Options":"nosniff",
    "Cache-Control":"no-store"
  }});
}
