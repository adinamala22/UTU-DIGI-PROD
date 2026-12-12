import { loadSecrets } from "../secrets";
import "server-only";
import { sendEmail } from "../email";
import { getSettings } from "../settings";
import { academyUrl } from "./auth";

const esc = (s: string) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function shell(title: string, bodyHtml: string, cta?: { href: string; label: string }) {
  const s = await getSettings();
  const c1 = s.theme.primary || "#7e5bff";
  const btn = cta
    ? `<p style="margin:24px 0;text-align:center"><a href="${esc(cta.href)}" style="background:${c1};color:#fff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:10px;display:inline-block">${esc(cta.label)}</a></p>
       <p style="font-size:12px;color:#6b7280;word-break:break-all;text-align:center">Button not working? Copy this link:<br>${esc(cta.href)}</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#0b0b14;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#15151f;border-radius:16px;padding:28px;color:#e5e7eb">
<tr><td><p style="margin:0 0 4px;font-size:13px;color:#9ca3af">${esc(s.store.name)} Academy</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#fff">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#c4c8d4">${bodyHtml}</div>${btn}
<p style="margin-top:24px;font-size:12px;color:#6b7280">This email is personal to you. Never forward it. Course videos carry your name and email as a watermark.</p>
</td></tr></table></td></tr></table></body></html>`;
}

export async function sendVerifyEmail(to: string, name: string, token: string) {
  await loadSecrets();
  const href = `${academyUrl("/verify")}?t=${encodeURIComponent(token)}`;
  const html = await shell("Confirm your email", `<p>Hi ${esc(name)},</p><p>Tap the button to confirm your email. Your courses open after this.</p>`, {
    href,
    label: "Confirm my email",
  });
  return sendEmail(to, "Confirm your email to open your course", html, `Confirm your email: ${href}`);
}

export async function sendResetEmail(to: string, name: string, token: string) {
  await loadSecrets();
  const href = `${academyUrl("/reset")}?t=${encodeURIComponent(token)}`;
  const html = await shell(
    "Reset your password",
    `<p>Hi ${esc(name)},</p><p>Someone asked to reset your password. The link works once and expires in 30 minutes. If it wasn't you, ignore this email.</p>`,
    { href, label: "Set a new password" },
  );
  return sendEmail(to, "Reset your Academy password", html, `Reset your password (30 min): ${href}`);
}
