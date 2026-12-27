import { renderToString } from "react-dom/server";
import { catalog } from "./core";
import { isTeacher } from "./storage";
import { hosting } from "./site";
import Home from "@/app/home";
import Teacher from "@/app/teacher";
import type { Catalog } from "@/lib/winter";
export async function render(admin:boolean,version:string){
  const signedIn=isTeacher();
  const showFiling=hosting==="shanghai";
  const data=admin?{signedIn,showFiling}:await catalog();
  const body=renderToString(admin?<Teacher signedIn={signedIn} showFiling={showFiling}/>:<Home initial={data as Catalog}/>);
  const json=JSON.stringify(data).replaceAll("<","\\u003c").replaceAll(">","\\u003e").replaceAll("&","\\u0026");
  const entry=admin?"admin":"main";
  const title=admin?"老师管理 · 2027 寒假数学思维冬令营":"2027 寒假数学思维冬令营报名 · Mr Dai 数理化思维培养工作室";
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#fff9ee">
<title>${title}</title><meta name="description" content="上海嘉定 · 戴老师授课。查看六、七、八年级的课程安排、上课时间与可报班级，每班限 12 人。">
<link rel="icon" href="/studio/mark.webp" type="image/webp">
${admin?"":'<link rel="preload" href="/studio/brush.woff2" as="font" type="font/woff2" crossorigin><meta property="og:title" content="2027 寒假数学思维冬令营 · 上海嘉定"><meta property="og:description" content="六至八年级逐讲安排、高清海报与师资介绍。每班限 12 人。"><meta property="og:image" content="'+new URL("/studio/skyline.webp",process.env.SITE_ORIGIN||"http://127.0.0.1:8080").href+'">'}
<link rel="stylesheet" href="/${entry}.css?v=${version}">
<script defer src="/${entry}.js?v=${version}"></script></head>
<body><div id="app">${body}</div><script id="initial" type="application/json">${json}</script>
<noscript>请开启 JavaScript 后使用报名功能，或联系戴老师微信 A18501687786。</noscript></body></html>`;
}
