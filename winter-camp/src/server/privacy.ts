import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import type { Booking } from "@/lib/winter";

const hex = process.env.DATA_KEY || "";
if(!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("DATA_KEY must contain 32 random bytes as hex");
const derive = (name:string) => createHmac("sha256", Buffer.from(hex,"hex")).update("math-camp/v1/"+name).digest();
const dataKey=derive("data"), indexKey=derive("index");
export function indexTag(field:string,value:string) {
  return createHmac("sha256",indexKey).update(field+"\0"+value).digest("hex");
}
export function seal(code:string,field:string,plaintext:string) {
  const nonce=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",dataKey,nonce);
  cipher.setAAD(Buffer.from(code+"/"+field));
  const data=Buffer.concat([cipher.update(plaintext,"utf8"),cipher.final()]);
  return Buffer.concat([nonce,cipher.getAuthTag(),data]).toString("base64");
}
function read(code:string,field:string,ciphertext:string) {
  const data=Buffer.from(ciphertext,"base64");
  const decipher=createDecipheriv("aes-256-gcm",dataKey,data.subarray(0,12));
  decipher.setAAD(Buffer.from(code+"/"+field));
  decipher.setAuthTag(data.subarray(12,28));
  return Buffer.concat([decipher.update(data.subarray(28)),decipher.final()]).toString("utf8");
}
export function reveal(b:Booking):Booking {
  return {...b, student:read(b.code,"student",b.student),mobile:read(b.code,"mobile",b.mobile)};
}
