import { NextResponse, type NextRequest } from "next/server";
import { photoUri } from "@/lib/explore/google";

// A Google Maps photo for a vendor profile. Each call is billed by Google, so only this site's own pages may ask.
export async function GET(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new NextResponse(null, { status: 403 });
  const name = req.nextUrl.searchParams.get("n") ?? "";
  const width = Number(req.nextUrl.searchParams.get("w")) || 800;
  const uri = await photoUri(name, width);
  if (!uri) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(uri, { status: 302, headers: { "Cache-Control": "private, max-age=3600" } });
}
