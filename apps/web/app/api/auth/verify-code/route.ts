import { NextResponse } from "next/server";
import { verifyCode } from "@/lib/auth-codes";

export async function POST(req: Request) {
  const { email, code } = await req.json();
  if (!email || !code) return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  if (!verifyCode(email, code)) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
