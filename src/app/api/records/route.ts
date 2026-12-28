import { NextRequest, NextResponse } from "next/server";
import { execute, login, logout } from "@/services/connected/server";
import type { Command } from "@/types/connected";

const headers = { "Cache-Control":"private, no-store" };

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const secure = request.nextUrl.protocol === "https:";
  const host = request.headers.get("host");
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
  const name = secure ? "__Host-smartcast" : "smartcast-local";
  const cookie = { name, secure, httpOnly:true, sameSite:"strict" as const, path:"/" };
  const reject = (status: number) => NextResponse.json({error:true},{status,headers});
  if (process.env.SMARTCAST_CONNECTED !== "true") return reject(404);
  if (!host || (!secure && !local) || origin !== request.nextUrl.protocol + "//" + host ||
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site") return reject(403);
  try {
    const input = await request.text();
    if (input.length > 8192) return reject(413);
    const command = JSON.parse(input) as Command;
    const token = request.cookies.get(name)?.value;
    if (command.op === "logout") {
      const response = NextResponse.json({ok:true},{headers});
      response.cookies.set({...cookie,value:"",maxAge:0});
      if (token) await logout(token).catch(() => undefined);
      return response;
    }
    if (command.op === "login") {
      const session = await login(command);
      const response = NextResponse.json({ok:true},{headers});
      response.cookies.set({...cookie,value:session.token,maxAge:session.seconds});
      return response;
    }
    if (!token) return reject(401);
    const output = await execute(token,command);
    return output instanceof Response ? output : NextResponse.json(output,{headers});
  } catch {
    return reject(403);
  }
}
