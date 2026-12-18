import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { CAMP_CONTACT, CAMP_POLICY, samples } from "@/lib/winter";
import { schema } from "./schema";
import { indexTag } from "./privacy";

const dir=resolve(process.env.DATA_DIR || "data");
// Running without the mounted disk must never silently start a second, empty roster.
if(process.env.RAILWAY_ENVIRONMENT_ID && resolve(process.env.RAILWAY_VOLUME_MOUNT_PATH || ".")!==dir)
  throw new Error("Persistent data volume missing or mounted at the wrong path");
mkdirSync(dir,{recursive:true,mode:0o700});
const sql=new DatabaseSync(resolve(dir,"camp.sqlite"));
sql.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON");
function transaction<T>(fn:()=>T):T {
  sql.exec("BEGIN IMMEDIATE");
  try {const result=fn();sql.exec("COMMIT");return result;}
  catch(e){sql.exec("ROLLBACK");throw e;}
}
const check=indexTag("database","math-camp-2027");
transaction(()=>{
  const version=sql.prepare("PRAGMA user_version").get()?.user_version;
  if(version===0) {
    sql.exec(schema);
    sql.prepare("INSERT INTO metadata(key,value) VALUES('key-test',?)").run(check);
    sql.prepare("INSERT INTO studio(id,mode,contact,payment,revision) VALUES (1,'paused',?,?,1)").run(CAMP_CONTACT,CAMP_POLICY);
    const insert=sql.prepare("INSERT INTO courses(id,name,grade,subject,start,end,lessons,intro,location,poster,price,visible,revision) VALUES(?,?,?,?,?,?,?,?,?,?,?,1,1)");
    for(const c of samples)insert.run(c.id,c.name,c.grade,c.subject,c.start,c.end,JSON.stringify(c.lessons),c.intro,c.location,c.poster,c.price);
    sql.exec("PRAGMA user_version=1");
  } else if(version!==1) throw new Error("Unexpected schema version");
  if(sql.prepare("SELECT value FROM metadata WHERE key='key-test'").get()?.value!==check)
    throw new Error("Configuration does not match the existing enrollment database");
  sql.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
});
export const authContext=new AsyncLocalStorage<boolean>();
export const isTeacher=()=>authContext.getStore()===true;
export function hasSession(digest:string) {
  return Boolean(sql.prepare("SELECT 1 FROM sessions WHERE digest=? AND expires>?").get(digest,Date.now()));
}
export function grantSession(digest:string,expires:number) {
  sql.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
  sql.prepare("INSERT INTO sessions(digest,expires) VALUES (?,?)").run(digest,expires);
}
export function endSession(digest:string) {
  sql.prepare("DELETE FROM sessions WHERE digest=?").run(digest);
}
export function ready(){return !!sql.prepare("SELECT 1 FROM studio WHERE id=1").get();}
export function shutdown(){sql.close();}

export type RunResult<T=unknown>={meta:{changes:number};results:T[]};
export class SqlStatement {
  constructor(private query:string,private args:SQLInputValue[]=[]){}
  bind(...args:SQLInputValue[]) {return new SqlStatement(this.query,args);}
  first<T=unknown>():T|null {return (sql.prepare(this.query).get(...this.args) as T|undefined)??null;}
  all<T=unknown>():RunResult<T> {
    return {results:sql.prepare(this.query).all(...this.args) as T[],meta:{changes:0}};
  }
  run():RunResult {
    const res=sql.prepare(this.query).run(...this.args);
    return {results:[],meta:{changes:Number(res.changes)}};
  }
  execute() {return /^\s*SELECT\b/i.test(this.query)?this.all():this.run();}
}
const connection = {
  prepare:(query:string)=>new SqlStatement(query),
  batch:(commands:SqlStatement[])=>transaction(()=>commands.map(c=>c.execute()))
};
export const db=()=>connection;
export const storage={
  put(id:string,bytes:ArrayBuffer,metadata:{httpMetadata:{contentType:string}}) {
    sql.prepare("INSERT INTO posters(id,mime,data) VALUES (?,?,?)").run(id,metadata.httpMetadata.contentType,Buffer.from(bytes));
  },
  delete(id:string) {
    sql.prepare("DELETE FROM posters WHERE id=?").run(id);
  },
  get(id:string) {
    const row=sql.prepare("SELECT mime,data FROM posters WHERE id=?").get(id);
    if(!row)return null;
    const body=Uint8Array.from(row.data as Uint8Array);
    return {body,size:body.length,httpMetadata:{contentType:String(row.mime)}};
  }
};
