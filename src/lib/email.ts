// Envoi d'e-mails transactionnels.
// Priorité : SMTP Gmail (nodemailer) si SMTP_USER + SMTP_PASS sont définis,
// sinon API Resend si RESEND_API_KEY est défini, sinon log console (dev).
import nodemailer from "nodemailer";

type SendEmailInput = { to: string; subject: string; html: string };

const devLog = (to: string, subject: string, html: string) => {
  console.log(`[email:dev] To=${to} | Subject=${subject}\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
  return { ok: true, dev: true };
};

async function sendViaSmtp({ to, subject, html }: SendEmailInput) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS?.replace(/\s/g, ""), // mot de passe d'application Gmail (espaces ignorés)
    },
  });
  await transporter.sendMail({
    from: process.env.EMAIL_FROM ?? `"AniBudget" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  });
}

async function sendViaResend({ to, subject, html }: SendEmailInput) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "AniBudget <no-reply@anibudget.app>",
      to,
      subject,
      html,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
}

export async function sendEmail(input: SendEmailInput): Promise<{ ok: boolean; dev?: boolean }> {
  const { to, subject, html } = input;
  try {
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      await sendViaSmtp(input);
      return { ok: true };
    }
    if (process.env.RESEND_API_KEY) {
      await sendViaResend(input);
      return { ok: true };
    }
    return devLog(to, subject, html);
  } catch (e) {
    console.error("[email] Échec envoi :", e);
    return { ok: false };
  }
}

export function passwordCodeEmail(code: string) {
  return {
    subject: "Ton code de vérification AniBudget",
    html: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ton code AniBudget</title>
</head>
<body style="margin:0; padding:0; background-color:#EEF4F1; font-family:'Segoe UI', Helvetica, Arial, sans-serif; color:#1F2D2A;">

  <div style="display:none; max-height:0; overflow:hidden; opacity:0;">
    Ton code AniBudget : ${code}. Il est valable 5 minutes.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#EEF4F1; padding:32px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px; background-color:#FFFFFF; border-radius:16px; overflow:hidden;">

          <tr>
            <td style="height:6px; background-color:#0F6E56; font-size:0; line-height:0;">&nbsp;</td>
          </tr>

          <tr>
            <td style="padding:16px 36px 0 36px; text-align:center;">
              <h1 style="margin:0; font-size:22px; line-height:30px; font-weight:700; color:#0F3D33;">
                Ton code de vérification
              </h1>
              <p style="margin:12px 0 0 0; font-size:15px; line-height:24px; color:#44544F;">
                Bonjour,<br>
                tu as demandé à changer ton mot de passe. Tape ce code dans l'application pour continuer :
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:24px 36px 8px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="background-color:#E6F2EE; border:2px solid #0F6E56; border-radius:12px; padding:16px 28px;">
                    <span style="font-family:'Courier New', Courier, monospace; font-size:36px; line-height:44px; font-weight:700; letter-spacing:10px; color:#0F6E56;">
                      ${code}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:8px 36px 0 36px; text-align:center;">
              <p style="margin:0; font-size:14px; line-height:22px; color:#44544F;">
                Ce code est valable <strong>5 minutes</strong> et ne peut être utilisé qu'une seule fois.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 36px 8px 36px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6F9F8; border-radius:10px;">
                <tr>
                  <td style="padding:14px 16px; font-size:13px; line-height:20px; color:#44544F;">
                    <strong style="color:#0F3D33;">Tu n'as rien demandé ?</strong><br>
                    Ignore simplement cet e-mail, ton mot de passe ne change pas.
                    Ne partage jamais ce code, même avec quelqu'un d'AniBudget.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 36px 32px 36px; text-align:center;">
              <p style="margin:0; font-size:12px; line-height:18px; color:#7A8A85;">
                AniBudget, ton budget, simplement.<br>
                Cet e-mail a été envoyé automatiquement, merci de ne pas y répondre.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`,
  };
}

export function passwordChangedEmail() {
  return {
    subject: "Ton mot de passe a été modifié — AniBudget",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0B2239">
        <h2 style="color:#006747;margin:0 0 12px">Mot de passe modifié</h2>
        <p>Ton mot de passe AniBudget vient d'être modifié.</p>
        <p><strong>Si ce n'est pas toi, contacte-nous immédiatement.</strong></p>
        <p style="color:#8a9a8e;font-size:12px;margin-top:24px">— L'équipe AniBudget</p>
      </div>`,
  };
}
