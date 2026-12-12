import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Readiness must not check taskboard41-api: the page degrades with a message instead (spec 001 AC-001.7). */
export function GET() {
  return NextResponse.json({ status: "ready" });
}
