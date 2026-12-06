import type { NextRequest } from "next/server";
import { analyticsConfig, assetsHost } from "@/lib/analytics/config";

// First-party proxy for PostHog: /ingest/* → PostHog Cloud, so tracker blockers don't drop events.
// The host is read at request time, like the token.
async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const cfg = analyticsConfig();
  if (!cfg) return new Response(null, { status: 204 });
  const { path } = await params;
  const upstream = path[0] === "static" || path[0] === "array" ? assetsHost(cfg.host) : cfg.host;
  // Keep the path exactly as sent (PostHog uses trailing slashes, e.g. /e/), minus our /ingest prefix.
  const url = new URL(`${upstream}${request.nextUrl.pathname.replace(/^\/ingest/, "")}${request.nextUrl.search}`);

  const headers = new Headers();
  for (const name of ["content-type", "content-encoding", "user-agent", "accept", "accept-encoding"]) {
    const v = request.headers.get(name);
    if (v) headers.set(name, v);
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip");
  if (ip) headers.set("x-forwarded-for", ip);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let res: Response;
  try {
    res = await fetch(url, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });
  } catch {
    return new Response(null, { status: 502 });
  }
  const out = new Headers(res.headers);
  // fetch already decoded the body; don't claim an encoding we no longer send.
  out.delete("content-encoding");
  out.delete("content-length");
  out.delete("set-cookie");
  return new Response(res.body, { status: res.status, headers: out });
}

export const GET = forward;
export const POST = forward;
export const OPTIONS = forward;
