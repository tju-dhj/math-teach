import { isIP } from "node:net";
import type { IncomingMessage } from "node:http";

const shanghai=process.env.SITE_ORIGIN==="https://bm.hanlinxueshi.asia";
const localProxy=process.env.TRUST_LOCAL_PROXY==="1";
if(localProxy && process.env.HOST_BIND!=="127.0.0.1")
  throw new Error("Local proxy mode requires a loopback listener");
if(shanghai && (process.env.RAILWAY_ENVIRONMENT_ID||!localProxy))
  throw new Error("The Shanghai site must run behind its own local proxy");
export const hosting=shanghai?"shanghai":process.env.RAILWAY_ENVIRONMENT_ID?"singapore":"local";

export function visitorIP(req:IncomingMessage){
  const peer=req.socket.remoteAddress||"unknown";
  // Caddy replaces X-Real-IP with the direct peer and strips forwarded input.
  if((localProxy && peer==="127.0.0.1")||process.env.RAILWAY_ENVIRONMENT_ID){
    const real=String(req.headers["x-real-ip"]||"").trim();
    if(isIP(real))return real;
  }
  return peer;
}
