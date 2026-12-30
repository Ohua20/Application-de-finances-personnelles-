import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  let expected: string;
  try {
    expected = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  } catch {
    return NextResponse.json({ message: "Configuration invalide." }, { status: 503 });
  }
  if (fetchSite === "cross-site" || (origin && origin !== expected) ||
      (!origin && request.headers.has("cookie"))) {
    return NextResponse.json({ message: "Origine refusée." }, { status: 403 });
  }
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > 131072)) {
    return NextResponse.json({ message: "Requête trop volumineuse." }, { status: 413 });
  }
  if (request.body) {
    const reader = request.clone().body?.getReader();
    let bytes = 0;
    try {
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 131072) {
          void reader.cancel();
          return NextResponse.json({ message: "Requête trop volumineuse." }, { status: 413 });
        }
      }
    } catch {
      return NextResponse.json({ message: "Requête invalide." }, { status: 400 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
