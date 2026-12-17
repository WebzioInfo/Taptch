import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;

  private getTransporter(): nodemailer.Transporter {
    if (this.transporter) return this.transporter;

    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();

    if (!host || !user || !pass) {
      throw new ServiceUnavailableException(
        'Email delivery is not configured on the server.',
      );
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    return this.transporter;
  }

  async sendPasswordResetConfirmation(to: string): Promise<void> {
    const subject = 'Your Taptch password was reset';
    const message = 'You can now sign in with your new password. If you made this change, no further action is needed.';
    const warning = 'If you didn’t reset your password, use Forgot password on the Taptch sign-in page immediately and contact support@taptch.com.';
    const info = await this.getTransporter().sendMail({
      from: process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim(),
      to,
      subject,
      text: [subject, message, warning].join('\n\n'),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#111;line-height:1.6">
          <h2 style="margin:0 0 12px;font-size:20px">${subject}</h2>
          <p style="font-size:15px;color:#444">${message}</p>
          <p style="background:#f5f5f5;border-radius:10px;padding:16px;font-size:14px">${warning}</p>
        </div>`,
    });
    if (info.rejected?.length) {
      throw new ServiceUnavailableException('Password reset confirmation was rejected.');
    }
  }

  async sendOtpEmail(
    to: string,
    code: string,
    purpose: 'email_otp' | 'reset_otp',
    ttlMinutes: number,
  ): Promise<{ messageId: string }> {
    const from = process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim();
    const subject =
      purpose === 'reset_otp'
        ? 'Your Taptch Password Reset Code'
        : 'Your Taptch Verification Code';
    const heading =
      purpose === 'reset_otp' ? 'Reset your password' : 'Verify your email';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #111111;">
        <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 600;">${heading}</h2>
        <p style="margin: 0 0 20px; font-size: 14px; color: #555555;">
          Use the 6-digit code below. It expires in ${ttlMinutes} minutes.
        </p>
        <div style="background: #f5f5f5; border-radius: 10px; padding: 16px; text-align: center; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #111111;">
          ${code}
        </div>
        <p style="margin: 20px 0 0; font-size: 12px; color: #888888;">
          If you didn't request this code, you can safely ignore this email.
        </p>
      </div>
    `;

    try {
      const transporter = this.getTransporter();
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        text: `${heading}: ${code} (expires in ${ttlMinutes} minutes)`,
        html,
      });

      this.logger.log(
        `OTP email dispatched (${purpose}) to=${to} messageId=${info.messageId}`,
      );

      if (Array.isArray(info.rejected) && info.rejected.length > 0) {
        throw new ServiceUnavailableException(
          'Email provider rejected the recipient address.',
        );
      }

      return { messageId: info.messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown SMTP error';
      this.logger.error(`OTP email delivery failed (${purpose}) to=${to}: ${msg}`);
      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      throw new ServiceUnavailableException(
        'Unable to send verification email. Please check email configuration or try again.',
      );
    }
  }
}
