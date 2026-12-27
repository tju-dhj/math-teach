// The original QR is an entry point only. No database, cookies or registration writes here.
const {createServer}=require("node:http");
const destination="https://bm.hanlinxueshi.asia";
const proof=/^([a-f0-9]{32}\.txt):([a-f0-9]{32,128})$/.exec(process.env.WECHAT_SITE_PROOF||"");
const safeFiles=/^\/(?:admin\/?|favicon\.svg|studio\/[\w.-]+|courses\/[\w.-]+|api\/(?:calendar|winter|poster\/[\w-]+|portrait\/[\w-]+))$/;
const server=createServer({headersTimeout:10000,requestTimeout:15000},(req,res)=>{
  const send=(status,content,type="text/plain; charset=utf-8",extra={})=>{
    res.writeHead(status,{"Content-Type":type,"Content-Length":Buffer.byteLength(content),
      "Cache-Control":"private, no-store","Referrer-Policy":"no-referrer",
      "X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff",
      "Content-Security-Policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'none'",...extra});
    res.end(req.method==="HEAD"?undefined:content);
  };
  if(req.method!=="GET"&&req.method!=="HEAD"){
    return send(409,JSON.stringify({error:"报名入口已更新，请重新打开首页后操作。"}),"application/json; charset=utf-8");
  }
  let url;
  try{url=new URL(req.url||"/","https://old.invalid")}catch{return send(400,"Bad request")}
  if(url.origin!=="https://old.invalid")return send(400,"Bad request");
  if(url.pathname==="/healthz")return send(200,'{"ok":true,"mode":"entry"}',"application/json");
  if(proof&&url.pathname==="/"+proof[1])return send(200,proof[2]);
  if(url.pathname==="/robots.txt")return send(200,"User-agent: *\nDisallow: /\n");
  const path=safeFiles.test(url.pathname)?url.pathname:"/";
  const to=new URL(destination+path);
  const course=url.searchParams.get("course");
  if(path==="/api/calendar"&&course&&/^[a-zA-Z0-9_-]{1,64}$/.test(course))to.searchParams.set("course",course);
  if(url.searchParams.has("download")&&/^\/(?:studio|courses|api\/poster)\//.test(path))to.searchParams.set("download","1");
  send(302,"报名网址已更新 "+to.href,"text/plain; charset=utf-8",{Location:to.href});
});
server.listen(Number(process.env.PORT||8080),process.env.HOST_BIND||"0.0.0.0",()=>console.log("Entry ready"));
process.once("SIGTERM",()=>server.close());
