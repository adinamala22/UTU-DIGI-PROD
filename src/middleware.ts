import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    const token = req.cookies.get("utu_admin")?.value;
    let ok = false;
    if (token && process.env.AUTH_SECRET) {
      ok = await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET)).then(
        () => true,
        () => false,
      );
    }
    if (!ok) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  // academy.urltuneup.com -> /academy/* (same app, same DB). Checkout, order and API paths are shared.
  const host = (req.headers.get("host") || "").split(":")[0].toLowerCase();
  const academyHost = (process.env.ACADEMY_HOST || "").toLowerCase();
  let res: NextResponse;
  if (academyHost && host === academyHost && !/^\/(academy|api|checkout|order|_next|uploads)(\/|$)/.test(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = pathname === "/" ? "/academy" : `/academy${pathname}`;
    res = NextResponse.rewrite(url);
  } else {
    res = NextResponse.next();
  }
  const secure = pathname.startsWith("/admin") || pathname.startsWith("/academy/learn") || pathname.startsWith("/api/learn");
  res.headers.set("X-Frame-Options", secure ? "DENY" : "SAMEORIGIN");
  if (pathname.startsWith("/academy/learn") || pathname.startsWith("/api/learn")) {
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("Permissions-Policy", "display-capture=(), camera=(), microphone=()");
  }
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads/).*)"] };
