import {build} from "esbuild";
import {mkdir,cp,readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {gzipSync,brotliCompressSync} from "node:zlib";
import {resolve} from "node:path";
const dest=resolve("release/public");
await mkdir(dest,{recursive:true});
await cp("public",dest,{recursive:true});
const common={minify:true,logLevel:"warning",bundle:true,jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'}};
await build({...common,entryPoints:["src/main.tsx","src/admin.tsx"],outdir:dest,platform:"browser",target:"es2020",external:["/*.webp","/*.svg","/*.woff2"],format:"iife"});
const hash=createHash("sha256");
for(const name of ["admin.js","admin.css","main.js","main.css"]) {
  const path=resolve(dest,name);
  const data=await readFile(path);
  hash.update(data);
  await writeFile(path+".br",brotliCompressSync(data));
  await writeFile(path+".gz",gzipSync(data,{level:9}));
}
await writeFile("release/version",hash.digest("hex").slice(0,12));
await build({...common,entryPoints:["src/server/index.ts"],outfile:"release/server.cjs",platform:"node",format:"cjs",target:"node24",minify:false});
await build({...common,entryPoints:["src/lib/winter.ts"],outfile:"release/calendar-test.cjs",platform:"node",format:"cjs",target:"node24"});
await build({...common,entryPoints:["src/lib/months.ts"],outfile:"release/months-test.cjs",platform:"node",format:"cjs",target:"node24"});
