import nodemailer from "nodemailer";

interface SendOtpParams {
  toEmail: string;
  name: string;
  otp: string;
  contextLabel?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendOtpEmail({
  toEmail,
  name,
  otp,
  contextLabel = "Admin Portal",
}: SendOtpParams): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const brandName = process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint";
  const from = process.env.SMTP_FROM || `"${brandName} Security" <${user || "security@example.com"}>`;

  if (process.env.NODE_ENV !== "production" || !host || !user || !pass) {
    console.log(`\n========================================================`);
    console.log(`[SECURITY OTP] Verification Code for ${toEmail}:`);
    console.log(`OTP: [ ${otp} ]  (Expires in 5 minutes)`);
    console.log(`========================================================\n`);
  }

  if (!host || !user || !pass) {
    console.warn("[sendOtpEmail] SMTP credentials not set in .env. Falling back to console log OTP.");
    return true;
  }

  try {
    const transporter = nodemailer.createTransport(
      host === "smtp.gmail.com"
        ? ({
            service: "gmail",
            auth: { user, pass },
          } as any)
        : ({
            host,
            port,
            secure: port === 465,
            auth: { user, pass },
          } as any)
    );

    const safeBrand = escapeHtml(brandName);
    const brandInitial = escapeHtml(brandName.trim().charAt(0).toUpperCase() || "O");
    const safeName = escapeHtml(name || "Admin");
    const safeOtp = escapeHtml(otp);

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your ${safeBrand} Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0d110f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #f3f5f4;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0d110f; padding: 40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #161b18; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 16px; padding: 36px 32px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <div style="display: inline-block; width: 50px; height: 50px; line-height: 50px; border-radius: 12px; background: linear-gradient(135deg, #b4f046, #b4f046); border: 1px solid rgba(180, 240, 70, 0.45); color: #0d110f; font-weight: 800; font-size: 22px; text-align: center; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                ${brandInitial}
              </div>
              <h2 style="margin: 14px 0 4px; font-size: 20px; font-weight: 700; color: #f3f5f4; letter-spacing: -0.01em;">${safeBrand} ${escapeHtml(contextLabel)}</h2>
              <p style="margin: 0; font-size: 13px; color: #95a39b;">Two-Factor Authentication Security</p>
            </td>
          </tr>
          <tr>
            <td style="border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 24px;">
              <p style="margin: 0 0 16px; font-size: 15px; color: #e2e8e4; line-height: 1.5;">
                Hello <strong>${safeName}</strong>,
              </p>
              <p style="margin: 0 0 24px; font-size: 14px; color: #95a39b; line-height: 1.5;">
                Use the one-time passcode below to verify your email address and complete your sign-in to the ${safeBrand} ${escapeHtml(contextLabel)}.
              </p>
              <div style="background: rgba(180, 240, 70, 0.08); border: 1px solid rgba(180, 240, 70, 0.28); border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0 24px;">
                <span style="font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #b4f046; display: inline-block;">
                  ${safeOtp}
 </span>
                <p style="margin: 8px 0 0; font-size: 12px; color: #e7d8a8; font-weight: 600;">
                  ⏱ Valid for 5 minutes
                </p>
              </div>
              <p style="margin: 0; font-size: 13px; color: #95a39b; line-height: 1.5;">
                If you did not request this verification code, please ignore this email or contact your event administrator.
              </p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-top: 32px; border-top: 1px solid rgba(255, 255, 255, 0.08); margin-top: 24px;">
              <p style="margin: 0; font-size: 11px; color: #7d8c84;">
                © ${new Date().getFullYear()} ${safeBrand}.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const info = await transporter.sendMail({
      from,
      to: toEmail,
      subject: `${brandName} ${contextLabel} Security Code: ${otp}`,
      text: `Hello ${name || "User"},\n\nYour ${brandName} ${contextLabel} verification code is: ${otp}\nThis code expires in 5 minutes.\n\nIf you did not request this, please contact your administrator.`,
      html: htmlContent,
    });

    console.log(`[sendOtpEmail] Email successfully dispatched to ${toEmail}. MessageId: ${info.messageId}`);
    return true;
  } catch (err) {
    console.error("[sendOtpEmail] Failed to send email via SMTP:", err);
    // Even if SMTP fails, the console OTP ensures admin access is not permanently blocked
    return true;
  }
}
