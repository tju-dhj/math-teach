import { ZodError } from "zod";
import { MAX_POSTER_BYTES } from "@/lib/winter";
import { catalog, ClientError, handle, teacher } from "./core";


function json(body:unknown,status=200) {
  return Response.json(body,{status,headers:{
    "Cache-Control":"private, no-store, max-age=0",
    "X-Content-Type-Options":"nosniff",
    "Cross-Origin-Resource-Policy":"same-origin",
    "Referrer-Policy":"no-referrer"
  }});
}
function failure(error:unknown) {
  if(error instanceof ClientError) return json({error:error.message},error.status);
  if(error instanceof ZodError || error instanceof SyntaxError) return json({error:"信息格式不正确，请核对填写内容。"},400);
  console.error("Winter API failed", error instanceof Error ? error.name : "unknown");
  return json({error:"暂时无法连接报名系统，请稍后重试。"},503);
}
export async function getCatalog() {
  try { return json(await catalog()); }
  catch(e){ return failure(e); }
}
export async function action(request:Request) {
  try {
    const origin=request.headers.get("origin");
    const type=request.headers.get("content-type")?.toLowerCase() || "";
    const multipart=type.startsWith("multipart/form-data;");
    if((!type.startsWith("application/json") && !multipart) ||
      (origin && origin !== new URL(request.url).origin) ||
      request.headers.get("sec-fetch-site")==="cross-site") return json({error:"请在报名网页内操作。"},403);
    if(Number(request.headers.get("content-length"))>(multipart?MAX_POSTER_BYTES+130000:130000))return json({error:"提交信息过长。"},413);
    let payload:string;
    let poster:File|undefined;
    if(multipart){
      if(!origin || !(await teacher()).allowed)return json({error:"仅工作室管理员可以上传图片。"},403);
      const form=await request.formData();
      const upload=form.get("poster");
      const body=form.get("payload");
      if(!upload||typeof upload==="string"||typeof body!=="string")return json({error:"请选择要上传的图片。"},400);
      payload=body;poster=upload;
    }else payload=await request.text();
    if(payload.length>65000)return json({error:"提交信息过长。"},413);
    const data=JSON.parse(payload);
    if(!data || typeof data!=="object" || Array.isArray(data))return json({error:"请检查提交信息。"},400);
    if(multipart && data.action!=="course" && data.action!=="instructor") return json({error:"只支持课程海报或教师头像。"},400);
    return json(await handle(request,data,poster));
  } catch(e){return failure(e)}
}
