import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { calendar } from "./calendar";
import { action, getCatalog } from "./api";
import { readPoster } from "./core";
import { render } from "./page";
import { authContext, ready, shutdown } from "./storage";
import { authenticated, failure, session, tooMany } from "./session";
import { MAX_POSTER_BYTES } from "@/lib/winter";

const port=Number(process.env.PORT||8080);
const origin=new URL(process.env.SITE_ORIGIN||"http://127.0.0.1:"+port).origin;
if(process.env.RAILWAY_ENVIRONMENT_ID && !origin.startsWith("https://"))throw new Error("An HTTPS public URL is required");
const version=readFileSync(join(__dirname,"version"),"utf8").trim();
const assets=new Map<string,string>([
  ["/main.js","text/javascript; charset=utf-8"],["/admin.js","text/javascript; charset=utf-8"],
  ["/main.css","text/css; charset=utf-8"],["/admin.css","text/css; charset=utf-8"],["/favicon.svg","image/svg+xml"],
  ...["winter","math","science","gift","courses/grade-6","courses/grade-7","courses/grade-8"].map(n=>["/"+n+".webp","image/webp"] as [string,string])
]);
const sharedHeaders:Record<string,string>={
  "Content-Security-Policy":"default-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'",
  "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY",
  "Permissions-Policy":"camera=(), microphone=(), geolocation=()","Cache-Control":"private, no-store, max-age=0"
};
const enc=(req:IncomingMessage)=>req.headers["accept-encoding"]||"";
async function route(req:IncomingMessage){
  const url=new URL(req.url||"/",origin);
  if(url.origin!==origin)return failure(400,"链接不正确。");
  const path=url.pathname;
  const ip=(process.env.RAILWAY_ENVIRONMENT_ID && String(req.headers["x-real-ip"]||"").split(",")[0].trim())||req.socket.remoteAddress||"unknown";
  const cookie=req.headers.cookie||"";
  const admin=authenticated(cookie);
  return authContext.run(admin,async()=>{
    if(req.method==="GET"||req.method==="HEAD"){
      if(path==="/healthz")return Response.json({ok:ready()},{status:ready()?200:503});
      if(path==="/"||path==="/admin"||path==="/admin/"){
        const html=await render(path!=="/",version);
        return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8"}});
      }
      if(path==="/api/winter")return getCatalog();
      if(path==="/api/calendar")return calendar(new Request(url));
      if(path.startsWith("/api/poster/"))return readPoster(path.slice(12));
      const mime=assets.get(path);
      if(mime){
        const compress=/\.(js|css)$/.test(path);
        const encoding=compress?(/\bbr\b/.test(enc(req))?"br":/\bgzip\b/.test(enc(req))?"gzip":""):"";
        const file=readFileSync(join(__dirname,"public",path)+(encoding==="br"?".br":encoding?".gz":""));
        const cache=compress?(url.searchParams.get("v")===version?"public, max-age=31536000, immutable":"no-cache"):"public, max-age=86400";
        const headers:Record<string,string>={"Content-Type":mime,"Cache-Control":cache,"Vary":"Accept-Encoding"};
        if(encoding)headers["Content-Encoding"]=encoding;
        return new Response(new Uint8Array(file),{headers});
      }
      if(path==="/robots.txt")return new Response("User-agent: *\nDisallow: /\n");
      return failure(404,"页面不存在。");
    }
    if(req.method!=="POST"||!(path==="/api/winter"||path==="/api/session"))
      return failure(405,"不支持此操作。");
    const mime=req.headers["content-type"]||"";
    const multipart=mime.startsWith("multipart/form-data;");
    if(req.headers.origin!==origin||req.headers["sec-fetch-site"]==="cross-site")
      return failure(403,"请从正式报名页面提交。");
    if(multipart&&(!admin||path!=="/api/winter"))return failure(403,"请先登录老师后台。");
    if(!multipart&&!/^application\/json(?:\s*;|$)/i.test(mime))return failure(415,"不支持此请求格式。");
    const limit=multipart?MAX_POSTER_BYTES+130000:path==="/api/session"?1024:130000;
    if(Number(req.headers["content-length"])>limit)return failure(413,"提交内容过长。");
    if(tooMany("all",ip,220,60000))return failure(429,"操作频繁，请稍后再试。");
    let total=0;
    const chunks:Buffer[]=[];
    for await(const chunk of req){
      total+=chunk.length;
      if(total>limit)return failure(413,"提交内容过长。");
      chunks.push(chunk);
    }
    const bytes=Buffer.concat(chunks);
    const request=new Request(url,{method:"POST",headers:{"origin":origin,"content-type":mime,"cookie":cookie},
      body:new Uint8Array(bytes)});
    if(path==="/api/session")return session(request,ip);
    if(!multipart&&!admin){
      let kind;
      try{kind=JSON.parse(bytes.toString("utf8"))?.action;}catch{return failure(400,"提交格式不正确。")}
      const isNew=kind==="reserve";
      if(tooMany(isNew?"reserve":"query",ip,isNew?36:90,isNew?300000:60000))
        return failure(429,"操作频繁，请稍后再试。");
    }
    return action(request);
  });
}
async function send(req:IncomingMessage,res:ServerResponse,response:Response){
  let data:Uint8Array=new Uint8Array(await response.arrayBuffer());
  const headers={...sharedHeaders,...Object.fromEntries(response.headers)};
  // Response headers override the no-store default only for public, immutable assets.
  for(const [k,v] of Object.entries(headers))res.setHeader(k,v);
  if(!response.headers.has("content-encoding")&&data.length>1000&&
     /^(text\/html|application\/json)/.test(response.headers.get("content-type")||"")&&/\bgzip\b/.test(enc(req))){
    data=gzipSync(data);res.setHeader("Content-Encoding","gzip");res.setHeader("Vary","Accept-Encoding");
  }
  res.setHeader("Content-Length",data.length);
  res.statusCode=response.status;
  res.end(req.method==="HEAD"?undefined:data);
}
const server=createServer({requestTimeout:30000,headersTimeout:12000},async(req,res)=>{
  try{await send(req,res,await route(req));}
  catch(e){
    console.error("Request failed",e instanceof Error?e.name:"error");
    if(!res.headersSent)await send(req,res,failure(503,"服务暂时不可用，请稍后再试。"));
    else res.end();
  }
});
server.listen(port,process.env.HOST_BIND||"0.0.0.0",()=>console.log("Camp ready on port",port));
for(const sig of ["SIGTERM","SIGINT"])process.once(sig,()=>server.close(()=>{shutdown();process.exit(0);}));
