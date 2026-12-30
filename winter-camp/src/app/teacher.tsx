import { useState } from "react";
import type { FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { Brand, Busy, Notice } from "./ui";
import StudioPanel from "./admin/studio";
import Filing from "./filing";

export default function Teacher({signedIn,showFiling}:{signedIn:boolean;showFiling:boolean}){
  const [key,change]=useState(""),[busy,wait]=useState(false),[error,warn]=useState("");
  async function authenticate(e?:FormEvent) {
    e?.preventDefault();
    if(busy)return;
    wait(true);warn("");
    try{
      const response=await fetch("/api/session",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(signedIn?{logout:true}:{password:key.trim()})});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error || "请确认管理口令。");
      change("");location.replace("/admin");
    }catch(e){warn(e instanceof Error && !(e instanceof TypeError)?e.message:"暂时无法连接，请重新操作。");wait(false)}
  }
  return <div className="workspace">
    <header className="topbar"><div className="wrap header-row"><Brand/>
      <div className="header-tools"><a href="/" className="link">家长端</a>
      {signedIn&&<button className="link secondary" disabled={busy} onClick={()=>void authenticate()}>退出登录</button>}</div>
    </div></header>
    {signedIn?<><Notice>{error}</Notice><StudioPanel/></>:<main className="auth-card">
      <span className="auth-icon"><ShieldCheck size={32}/></span>
      <h1>老师管理</h1>
      <p>核对报名、记录到账时间和查看数学赠课资格</p>
      <form onSubmit={authenticate} className="teacher-form">
        <label>管理口令
          <input type="password" autoComplete="current-password" name="password" required maxLength={128}
            value={key} disabled={busy} placeholder="输入工作室管理口令" onChange={e=>change(e.target.value)}/>
        </label>
        <Notice>{error}</Notice>
        <button className="primary" disabled={busy} type="submit"><Busy busy={busy} text="登录中…">登录管理后台</Busy></button>
      </form>
      <a href="/" className="link">我是家长，前往选课报名</a>
    </main>}
    {showFiling&&<Filing/>}
  </div>;
}
