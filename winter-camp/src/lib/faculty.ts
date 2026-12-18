import type { Subject } from "./winter";

export type Instructor = {
  subject:Subject; name:string; credential:string; bio:string;
  avatar:string|null; visible:boolean; revision:number;
};

export const founder:Instructor = {
  subject:"数学", name:"戴老师", visible:true, revision:0, avatar:null,
  credential:"同济大学人工智能专业博士研究生 · 高中数学教师资格证",
  bio:[
    "曾任知名教育机构理科教学负责人，积累了丰富的线上线下混合教学经验。戴老师独创“博士数学思维”教学法，用启发式提问引导学生画图、验证、讲解自己的思路，在课堂互动中培养系统化思维和学科核心素养。",
    "他尤其重视知识迁移。学生在数学课上学会用图像描述变量关系，也能把这个方法带到物理和化学问题中，逐步形成跨学科的思维模型和独立学习的能力。",
    "据戴老师介绍，过往辅导的学员在 3 至 6 个月内单科成绩平均提升 30%，多名学员考入交附、嘉一、嘉二中。以上为往期教学情况，个人学习表现因人而异。"
  ].join("\n")
};
export function initialInstructor(subject:Subject):Instructor {
  return subject==="数学"?{...founder}:{subject,name:"",credential:"",bio:"",avatar:null,visible:false,revision:0};
}
export function portrait(p:Instructor){
  return p.avatar?"/api/portrait/"+p.avatar:p.subject==="数学"?"/studio/dai.webp":"";
}
export const RESUME="/studio/mr-dai.pdf";
export const MAX_PORTRAIT=2*1024*1024;
