import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Pencil, UserRound, Plus, Eye, EyeOff } from "lucide-react";
import { MAX_PORTRAIT, portrait, RESUME, type Instructor } from "@/lib/faculty";
import { Busy, Notice, Sheet } from "../ui";
import type { Send } from "./course";

export function FacultyCards({items,onEdit}:{items:Instructor[];onEdit:(p:Instructor)=>void}){
  return <div className="admin-profiles">
    {items.map(p=><article key={p.subject}>
      <div className="admin-profile-top">
        <span className="admin-photo">{portrait(p)?<img src={portrait(p)} alt=""/>:<UserRound size={34}/>}</span>
        <div><h2>{p.subject}教师</h2><p>{p.name||"暂未填写"}{p.subject==="数学"&&" · 创始人"}</p></div>
      </div>
      <div className="admin-profile-bottom">
        <span className={"visible-state"+(p.visible?" is-on":"")}>{p.visible?<Eye size={16}/>:<EyeOff size={16}/>}{p.visible?"展示中":p.revision?"草稿":"待公布"}</span>
        <button className="ghost" onClick={()=>onEdit(p)} aria-label={"编辑"+p.subject+"教师介绍"}>{p.name?<Pencil size={16}/>:<Plus size={16}/>}{p.name?"编辑介绍":"添加老师"}</button>
      </div>
    </article>)}
    <p className="smallprint">教师介绍和班级分别发布。在“班级课表”中新增班级，选择对应科目，填写课时和海报后即可开放报名。</p>
  </div>
}
export function EditFaculty({profile,close,busy,send,serverError}:{
  profile:Instructor;close:()=>void;busy:boolean;send:Send;serverError:string
}){
  const [p,update]=useState(profile),[file,attach]=useState<File>(),[thumb,show]=useState(""),[error,warn]=useState("");
  const founder=p.subject==="数学";
  useEffect(()=>{
    if(!file){show("");return;}
    const preview=URL.createObjectURL(file);show(preview);
    return ()=>URL.revokeObjectURL(preview);
  },[file]);
  const photo=thumb||portrait(p);
  function pick(f?:File){
    if(!f)return;
    if(!f.size||f.size>MAX_PORTRAIT||!["image/png","image/jpeg","image/webp"].includes(f.type)){
      warn("请选择 2 MB 以内的 PNG、JPG 或 WebP 头像。");return;
    }
    attach(f);warn("");
  }
  async function save(e:FormEvent){
    e.preventDefault();
    if(busy)return;
    if(p.visible&&(!p.name.trim()||!p.bio.trim())){warn("公开展示前请填写教师姓名和简介。");return;}
    warn("");
    if(await send({action:"instructor",profile:p},p.visible?p.subject+"师资介绍已发布":p.subject+"师资已保存为草稿",file)) close();
  }
  return <Sheet title={p.subject+"教师介绍"} close={close} busy={busy}
    footer={<><button className="ghost" disabled={busy} onClick={close}>取消</button>
      <button className="primary" disabled={busy} type="submit" form="profile-edit"><Busy busy={busy}>{p.visible?"保存并发布":"保存草稿"}</Busy></button></>}>
    <form className="admin-form" id="profile-edit" onSubmit={save}>
      <div className="image-field">
        <span className="admin-photo">{photo?<img src={photo} alt="教师头像预览"/>:<UserRound size={34}/>}</span>
        <div><div className="image-actions">
          <label className="image-picker"><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择教师头像"
            onChange={e=>{pick(e.target.files?.[0]);e.target.value=""}}/><span>{photo?"更换头像":"上传头像"}</span></label>
          {(p.avatar||file)&&<button type="button" className="link" onClick={()=>{attach(undefined);update({...p,avatar:null});warn("")}}>{founder?"恢复默认":"移除头像"}</button>}
        </div><p className="muted">请使用可公开的图片，大小不超过 2 MB。</p></div>
      </div>
      <label>教师姓名<input maxLength={28} readOnly={founder} value={p.name} onChange={e=>update({...p,name:e.target.value})} placeholder="家长看到的教师称呼"/></label>
      <label>学历与资质<input maxLength={128} value={p.credential} onChange={e=>update({...p,credential:e.target.value})} placeholder="可选，如毕业院校、专业及教师资格"/></label>
      <label>教师简介<textarea rows={8} maxLength={1500} value={p.bio} onChange={e=>update({...p,bio:e.target.value})} placeholder="教学经历、教学方法与课堂特色，可分段填写"/></label>
      {founder?<p className="muted">创始人介绍将公开展示。修改网页资料不会改变<a className="link" href={RESUME} target="_blank" rel="noopener noreferrer">已发布的 PDF 简历</a>。</p>:
        <label className="check show-course"><input type="checkbox" checked={p.visible} onChange={e=>update({...p,visible:e.target.checked})}/>
          <span><b>在家长端展示</b><br/>取消勾选后，将隐藏本学科老师资料，已发布的课程仍可报名。</span></label>}
      <Notice>{error||serverError}</Notice>
    </form>
  </Sheet>
}
