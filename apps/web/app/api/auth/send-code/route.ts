import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Internal email delivery endpoint.
 *
 * The Go API owns verification codes (generation, bcrypt hash, persistence).
 * This route only transports a code that the API already stored, over HTTPS,
 * because some hosting providers block outbound SMTP.
 */
export async function POST(req: Request) {
  const secret = process.env.AUTH_EMAIL_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "email_not_configured" }, { status: 500 });
  }

  let payload: { email?: string; code?: string; secret?: string };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const { email, code } = payload;
  if (payload.secret !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ error: "email_required" }, { status: 400 });
  }
  if (!code || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "code_required" }, { status: 400 });
  }

  const html = `<div style="font-family:Arial,sans-serif;color:#1e1e2e">
<p>Tu código de verificación de FlowState es:</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold;margin:16px 0">${code}</p>
<p>Expira en 5 minutos.</p>
</div>`;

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
        html,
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
      html,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: "email_failed", detail: text }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
