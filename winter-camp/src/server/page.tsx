import { renderToString } from "react-dom/server";
import { catalog } from "./core";
import { isTeacher } from "./storage";
import { hosting } from "./site";
import Home from "@/app/home";
import Teacher from "@/app/teacher";
import { pageTitle, subjectFromLink, type Catalog } from "@/lib/winter";
export async function render(admin:boolean,version:string,link:string|null){
  const subject=subjectFromLink(link);
  const signedIn=isTeacher();
  const showFiling=hosting==="shanghai";
  const data=admin?{signedIn,showFiling}:{...await catalog(),initialSubject:subject};
  const body=renderToString(admin?<Teacher signedIn={signedIn} showFiling={showFiling}/>:<Home initial={data as Catalog} initialSubject={subject}/>);
  const json=JSON.stringify(data).replaceAll("<","\\u003c").replaceAll(">","\\u003e").replaceAll("&","\\u0026");
  const entry=admin?"admin":"main";
  const title=admin?"老师管理 · 2027 寒假数理化思维冬令营":pageTitle(subject);
  const description="上海嘉定 · "+(subject==="数学"?"六至八年级":"八年级")+subject+"小班制。查看逐讲安排、上课日历、课程海报与师资介绍。";
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#fff9ee">
<title>${title}</title><meta name="description" content="${description}">
<link rel="icon" href="/studio/mark.webp" type="image/webp">
${admin?"":'<link rel="preload" href="/studio/brush.woff2" as="font" type="font/woff2" crossorigin><meta property="og:title" content="2027 寒假'+subject+'思维冬令营 · 上海嘉定"><meta property="og:description" content="'+description+'"><meta property="og:image" content="'+new URL("/studio/skyline.webp",process.env.SITE_ORIGIN||"http://127.0.0.1:8080").href+'">'}
<link rel="stylesheet" href="/${entry}.css?v=${version}">
<script defer src="/${entry}.js?v=${version}"></script></head>
<body><div id="app">${body}</div><script id="initial" type="application/json">${json}</script>
<noscript>请开启 JavaScript 后使用报名功能，或联系戴老师微信 A18501687786。</noscript></body></html>`;
}
