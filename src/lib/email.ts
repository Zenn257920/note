import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends mail through Gmail SMTP. Configure with:
 *   GMAIL_USER           the Gmail address the mail is sent from
 *   GMAIL_APP_PASSWORD   a 16-character App Password (Google Account ->
 *                        Security -> 2-Step Verification -> App passwords).
 *                        A normal Gmail password does not work here.
 *
 * The transporter is created lazily so a missing configuration only
 * fails when an email is actually sent, not at server startup.
 */

let transporter: Transporter | null = null;

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    throw new Error(
      "Email sending is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD.",
    );
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
    });
  }
  return transporter;
}

/**
 * Password-reset link email. Called by Better Auth's built-in reset
 * flow (see auth.ts) with the reset URL it generated; the link is
 * valid for 1 hour (Better Auth's default resetPasswordTokenExpiresIn).
 */
export async function sendResetPasswordEmail(email: string, url: string) {
  const from = process.env.GMAIL_USER;
  await getTransporter().sendMail({
    from: `"Notebook" <${from}>`,
    to: email,
    subject: "Reset your Notebook password",
    text: `You asked to reset your Notebook password. Open this link to choose a new one (it expires in 1 hour): ${url} If you did not ask for this, you can ignore this email.`,
    html: `<p>You asked to reset your Notebook password. Open the link below to choose a new one (it expires in 1 hour):</p><p><a href="${url}">Reset my password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
  });
}
