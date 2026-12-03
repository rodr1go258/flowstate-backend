import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { setCode } from "@/lib/auth-codes";

export async function POST(req: Request) {
  const { email } = await req.json();
  if (!email) return NextResponse.json({ error: "email_required" }, { status: 400 });

  const code = String(Math.floor(100000 + Math.random() * 900000));
  setCode(email, code);

  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;

  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: gmailUser, pass: gmailPass },
    });
    try {
      await transporter.sendMail({
        from: `FlowState <${gmailUser}>`,
        to: email,
        subject: "Tu código de verificación de FlowState",
        html: `<p>Tu código es:</p><h2>${code}</h2><p>Expira en 5 minutos.</p>`,
      });
      return NextResponse.json({ ok: true });
    } catch (e) {
      return NextResponse.json({ error: "email_failed", detail: String(e) }, { status: 502 });
    }
  }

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
