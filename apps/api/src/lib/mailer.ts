import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { isProductionEnvironment } from './session';

export type OtpEmailPurpose = 'register' | 'reset' | 'set_password' | 'change_password';
export type SecurityAlertMethod = 'reset' | 'created' | 'changed';

type MailProvider = 'gmail_api' | 'gmail' | 'resend' | 'none';

const MAIL_TIMEOUT_MS = 10_000;

interface CachedGmailToken {
  fingerprint: string;
  accessToken: string;
  expiresAtMs: number;
}

let cachedGmailToken: CachedGmailToken | null = null;

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeMimeHeaderWord(value: string): string {
  const clean = sanitizeHeaderValue(value);
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function getGmailApiConfig() {
  const user = process.env.GMAIL_USER?.trim();
  const clientId =
    process.env.GMAIL_CLIENT_ID?.trim() || process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret =
    process.env.GMAIL_CLIENT_SECRET?.trim() || process.env.GOOGLE_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN?.trim();
  if (!user || !clientId || !clientSecret || !refreshToken) return null;
  return { user, clientId, clientSecret, refreshToken };
}

function getGmailConfig() {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  if (!user || !pass) return null;
  return { user, pass };
}

function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim() || 'Montra <onboarding@resend.dev>';
  if (!apiKey) return null;
  return { apiKey, from };
}

export function selectMailProvider(): MailProvider {
  const override = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (override === 'gmail_api' || override === 'gmail-api') {
    return getGmailApiConfig() ? 'gmail_api' : 'none';
  }
  if (override === 'gmail') return getGmailConfig() ? 'gmail' : 'none';
  if (override === 'resend') return getResendConfig() ? 'resend' : 'none';
  if (getGmailApiConfig()) return 'gmail_api';
  if (getGmailConfig()) return 'gmail';
  if (getResendConfig()) return 'resend';
  return 'none';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildBrandLayout(options: {
  title: string;
  preview: string;
  bodyHtml: string;
}): string {
  const logoUrl = process.env.EMAIL_LOGO_URL?.trim();
  const logoHtml = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="Montra" width="40" height="40" style="border-radius:12px;display:block;margin:0 auto 12px;" />`
    : `<div style="width:44px;height:44px;border-radius:999px;background:#080E49;color:#ffffff;font-weight:800;font-size:20px;line-height:44px;text-align:center;margin:0 auto 12px;">M</div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapeHtml(options.title)}</title></head>
<body style="margin:0;padding:24px;background:#F6F7FB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;color:#080E49;">
  <span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(options.preview)}</span>
  <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E9F2;border-radius:20px;padding:32px;">
    <div style="text-align:center;margin-bottom:24px;">
      ${logoHtml}
      <div style="font-size:18px;font-weight:800;color:#080E49;letter-spacing:-0.02em;">Montra</div>
    </div>
    ${options.bodyHtml}
    <hr style="border:none;border-top:1px solid #E7E9F2;margin:28px 0 16px;" />
    <p style="margin:0;font-size:12px;color:#64748B;text-align:center;line-height:1.5;">
      You received this email regarding your Montra account security.<br />
      If you didn't request this, you can safely ignore this email.
    </p>
  </div>
</body>
</html>`;
}

function buildOtpTemplate(purpose: OtpEmailPurpose, code: string, name?: string) {
  const greeting = name?.trim() ? `Hi ${escapeHtml(name.trim())},` : 'Hello,';
  const safeCode = escapeHtml(code);

  const meta: Record<
    OtpEmailPurpose,
    { subject: string; heading: string; intro: string; ignoreLine: string }
  > = {
    register: {
      subject: 'Your Montra verification code',
      heading: 'Verify your email address',
      intro: 'Enter this 6-digit code to finish creating your Montra account.',
      ignoreLine: 'If you did not try to sign up for Montra, you can ignore this email.',
    },
    reset: {
      subject: 'Reset your Montra password',
      heading: 'Reset your password',
      intro: 'Use this 6-digit code to reset the password for your Montra account.',
      ignoreLine:
        'If you did not request a password reset, please ignore this email — your account stays safe.',
    },
    set_password: {
      subject: 'Set up your Montra password',
      heading: 'Confirm password setup',
      intro: 'Enter this 6-digit code in Profile Settings to add a password to your Google-linked Montra account.',
      ignoreLine:
        'If you did not request this code, ignore this email and review your account activity.',
    },
    change_password: {
      subject: 'Confirm your Montra password change',
      heading: 'Confirm password change',
      intro: 'Enter this 6-digit code to verify your identity before changing your Montra password.',
      ignoreLine:
        'If you did not request a password change, ignore this email and review your account security.',
    },
  };

  const info = meta[purpose];
  const html = buildBrandLayout({
    title: info.subject,
    preview: `${info.subject}: ${code}`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#080E49;">${escapeHtml(info.heading)}</h1>
      <p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.6;">${greeting}</p>
      <p style="margin:0 0 20px;font-size:14px;color:#334155;line-height:1.6;">${escapeHtml(info.intro)}</p>
      <div style="background:#F6F7FB;border:1px solid #E7E9F2;border-radius:16px;padding:18px;text-align:center;margin:0 0 20px;">
        <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#080E49;font-variant-numeric:tabular-nums;padding-left:0.28em;">${safeCode}</div>
      </div>
      <p style="margin:0 0 8px;font-size:13px;color:#475569;">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
      <p style="margin:0;font-size:13px;color:#64748B;line-height:1.5;">${escapeHtml(info.ignoreLine)}</p>
    `,
  });

  const text = [
    info.heading,
    '',
    name?.trim() ? `Hi ${name.trim()},` : 'Hello,',
    info.intro,
    '',
    `Code: ${code}`,
    'Expires in 10 minutes. Do not share this code.',
    '',
    info.ignoreLine,
  ].join('\n');

  return { subject: info.subject, html, text };
}

function buildSecurityAlertTemplate(method: SecurityAlertMethod, name?: string) {
  const greeting = name?.trim() ? `Hi ${escapeHtml(name.trim())},` : 'Hello,';
  const copy: Record<SecurityAlertMethod, { subject: string; heading: string; detail: string }> = {
    reset: {
      subject: 'Your Montra password was reset',
      heading: 'Password reset confirmed',
      detail:
        'Your Montra password was just reset using a verified email code. All previous sessions have been signed out.',
    },
    created: {
      subject: 'A password was added to your Montra account',
      heading: 'Password sign-in enabled',
      detail:
        'A password was just added to your Google-linked Montra account. You can now sign in with either Google or your email and password.',
    },
    changed: {
      subject: 'Your Montra password was changed',
      heading: 'Password changed',
      detail:
        'Your Montra account password was just updated from Profile Settings. Other active sessions have been signed out.',
    },
  };

  const info = copy[method];
  const timestamp = new Date().toUTCString();

  const html = buildBrandLayout({
    title: info.subject,
    preview: info.subject,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#080E49;">${escapeHtml(info.heading)}</h1>
      <p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.6;">${greeting}</p>
      <p style="margin:0 0 16px;font-size:14px;color:#334155;line-height:1.6;">${escapeHtml(info.detail)}</p>
      <div style="background:#F6F7FB;border:1px solid #E7E9F2;border-radius:12px;padding:12px 16px;font-size:12px;color:#475569;">
        <strong>Time:</strong> ${escapeHtml(timestamp)}
      </div>
      <p style="margin:16px 0 0;font-size:13px;color:#BE123C;line-height:1.5;">
        If you did not make this change, reset your password immediately or contact support.
      </p>
    `,
  });

  const text = [
    info.heading,
    '',
    name?.trim() ? `Hi ${name.trim()},` : 'Hello,',
    info.detail,
    `Time: ${timestamp}`,
    '',
    'If you did not make this change, reset your password immediately.',
  ].join('\n');

  return { subject: info.subject, html, text };
}

async function getGmailAccessToken(
  cfg: NonNullable<ReturnType<typeof getGmailApiConfig>>,
  forceRefresh = false
): Promise<string> {
  const fingerprint = crypto
    .createHash('sha256')
    .update(`${cfg.clientId}:${cfg.refreshToken}`)
    .digest('hex');

  if (
    !forceRefresh &&
    cachedGmailToken &&
    cachedGmailToken.fingerprint === fingerprint &&
    cachedGmailToken.expiresAtMs > Date.now() + 60_000
  ) {
    return cachedGmailToken.accessToken;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAIL_TIMEOUT_MS);

  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        refresh_token: cfg.refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Gmail OAuth token HTTP ${response.status}: ${errText.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (!data.access_token) {
      throw new Error('Gmail OAuth token response missing access_token');
    }

    const expiresInSec = typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 3600;
    cachedGmailToken = {
      fingerprint,
      accessToken: data.access_token,
      expiresAtMs: Date.now() + expiresInSec * 1000,
    };

    return data.access_token;
  } finally {
    clearTimeout(timer);
  }
}

function buildRawMimeMessage(params: {
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): string {
  const boundary = `montra_${crypto.randomBytes(12).toString('hex')}`;
  const safeFromEmail = sanitizeHeaderValue(params.fromEmail);
  const safeTo = sanitizeHeaderValue(params.to);
  const encodedFromName = encodeMimeHeaderWord(params.fromName || 'Montra');
  const encodedSubject = encodeMimeHeaderWord(params.subject);
  const wrapBase64 = (input: string) =>
    Buffer.from(input, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');
  const textBase64 = wrapBase64(params.text);
  const htmlBase64 = wrapBase64(params.html);

  const lines = [
    `From: ${encodedFromName} <${safeFromEmail}>`,
    `To: ${safeTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    textBase64,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    htmlBase64,
    '',
    `--${boundary}--`,
  ];

  return Buffer.from(lines.join('\r\n'), 'utf8').toString('base64url');
}

async function sendViaGmailApi(to: string, subject: string, html: string, text: string) {
  const cfg = getGmailApiConfig();
  if (!cfg) {
    throw new Error('Gmail API (HTTPS) is not configured');
  }

  const fromName = process.env.EMAIL_FROM_NAME?.trim() || 'Montra';
  const raw = buildRawMimeMessage({
    fromName,
    fromEmail: cfg.user,
    to,
    subject,
    html,
    text,
  });

  const postMessage = async (accessToken: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MAIL_TIMEOUT_MS);
    try {
      return await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let accessToken = await getGmailAccessToken(cfg, false);
  let response = await postMessage(accessToken);

  if (response.status === 401) {
    cachedGmailToken = null;
    accessToken = await getGmailAccessToken(cfg, true);
    response = await postMessage(accessToken);
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gmail API HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }
}

async function sendViaGmail(to: string, subject: string, html: string, text: string) {
  const cfg = getGmailConfig();
  if (!cfg) {
    throw new Error('Gmail SMTP is not configured');
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: MAIL_TIMEOUT_MS,
    greetingTimeout: MAIL_TIMEOUT_MS,
    socketTimeout: MAIL_TIMEOUT_MS,
  });

  const fromName = process.env.EMAIL_FROM_NAME?.trim() || 'Montra';
  await transporter.sendMail({
    from: `"${fromName}" <${cfg.user}>`,
    to,
    subject,
    html,
    text,
  });
}

async function sendViaResend(to: string, subject: string, html: string, text: string) {
  const cfg = getResendConfig();
  if (!cfg) {
    throw new Error('Resend API is not configured');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAIL_TIMEOUT_MS);

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [to],
        subject,
        html,
        text,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Resend HTTP ${response.status}: ${body.slice(0, 200)}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function dispatchMail(to: string, subject: string, html: string, text: string): Promise<{
  delivered: boolean;
  provider: MailProvider;
  errorMessage?: string;
  isSandboxOrConfig?: boolean;
}> {
  const primary = selectMailProvider();
  const override = process.env.EMAIL_PROVIDER?.trim().toLowerCase();

  if (primary === 'none') {
    return {
      delivered: false,
      provider: 'none',
      errorMessage:
        'No email provider configured (GMAIL_REFRESH_TOKEN + OAuth creds, GMAIL_USER/GMAIL_APP_PASSWORD, or RESEND_API_KEY).',
      isSandboxOrConfig: true,
    };
  }

  const attemptOrder: MailProvider[] = [primary];
  if (!override) {
    const fallbacks: MailProvider[] = [];
    if (getGmailApiConfig()) fallbacks.push('gmail_api');
    if (getGmailConfig()) fallbacks.push('gmail');
    if (getResendConfig()) fallbacks.push('resend');
    for (const candidate of fallbacks) {
      if (!attemptOrder.includes(candidate)) attemptOrder.push(candidate);
    }
  }

  let lastErr = '';
  for (const provider of attemptOrder) {
    try {
      if (provider === 'gmail_api') {
        await sendViaGmailApi(to, subject, html, text);
      } else if (provider === 'gmail') {
        await sendViaGmail(to, subject, html, text);
      } else if (provider === 'resend') {
        await sendViaResend(to, subject, html, text);
      }
      return { delivered: true, provider };
    } catch (err: any) {
      lastErr = err?.message || String(err);
      console.error(`[Mailer] ${provider} failed for ${to}:`, lastErr);
    }
  }

  const isSandboxOrConfig =
    /not configured|validation_error|only send testing emails|enotfound|econnrefused|etimedout/i.test(
      lastErr
    );

  return {
    delivered: false,
    provider: primary,
    errorMessage: lastErr,
    isSandboxOrConfig,
  };
}

export interface OtpMailOutcome {
  ok: boolean;
  provider: MailProvider;
  sandboxNotice?: string;
  devOtpCode?: string;
  error?: string;
}

export function evaluateOtpMailOutcome(params: {
  to: string;
  purpose: OtpEmailPurpose;
  code: string;
  dispatch: Awaited<ReturnType<typeof dispatchMail>>;
}): OtpMailOutcome {
  const isProd = isProductionEnvironment();

  if (!isProd) {
    console.log(
      `[OTP DEV] purpose=${params.purpose} to=${params.to} provider=${params.dispatch.provider} delivered=${params.dispatch.delivered} code=${params.code}${
        params.dispatch.errorMessage ? ` notice="${params.dispatch.errorMessage}"` : ''
      }`
    );
  }

  if (params.dispatch.delivered) {
    return {
      ok: true,
      provider: params.dispatch.provider,
    };
  }

  if (!isProd) {
    const notice =
      params.dispatch.provider === 'none'
        ? 'Email delivery is not configured in local dev. Use the dev verification code shown below.'
        : 'Email could not be delivered in local dev. Use the dev verification code shown below.';
    return {
      ok: true,
      provider: params.dispatch.provider,
      sandboxNotice: notice,
      devOtpCode: params.code,
    };
  }

  return {
    ok: false,
    provider: params.dispatch.provider,
    error:
      'We could not send the verification email right now. Please try again shortly or sign in with Google.',
  };
}

export async function sendOtpEmail(params: {
  to: string;
  purpose: OtpEmailPurpose;
  code: string;
  name?: string;
}): Promise<OtpMailOutcome> {
  const { subject, html, text } = buildOtpTemplate(params.purpose, params.code, params.name);
  const dispatch = await dispatchMail(params.to, subject, html, text);
  return evaluateOtpMailOutcome({
    to: params.to,
    purpose: params.purpose,
    code: params.code,
    dispatch,
  });
}

/**
 * Non-blocking security alert email: catches and logs any delivery error
 * so password changes/resets still succeed even if email fails.
 */
export async function sendPasswordSecurityAlert(params: {
  to: string;
  method: SecurityAlertMethod;
  name?: string;
}): Promise<void> {
  try {
    const { subject, html, text } = buildSecurityAlertTemplate(params.method, params.name);
    await dispatchMail(params.to, subject, html, text);
  } catch (err) {
    console.error('[Mailer] Non-blocking security alert failed:', err);
  }
}
