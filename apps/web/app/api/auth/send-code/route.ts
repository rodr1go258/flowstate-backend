import { NextResponse } from "next/server";
import { setCode } from "@/lib/auth-codes";

export async function POST(req: Request) {
  const { email } = await req.json();
  if (!email) return NextResponse.json({ error: "email_required" }, { status: 400 });

  const code = String(Math.floor(100000 + Math.random() * 900000));
  setCode(email, code);

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "email_not_configured" }, { status: 500 });

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.AUTH_EMAIL_FROM || "onboarding@resend.dev",
      to: [email],
      subject: "Tu código de verificación de FlowState",
      html: `<p>Tu código es:</p><h2>${code}</h2><p>Expira en 5 minutos.</p>`,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: "email_failed", detail: text }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
