import { expect, it, vi } from 'vitest';
import { AuthService } from '../modules/auth/auth.service';
import { EmailService } from '../modules/auth/email.service';
import { sessions } from '../database/schema';

function fixture(existing = true) {
  const write = vi.fn().mockResolvedValue([{ id: 'credential' }]);
  const revoke = vi.fn().mockResolvedValue([]);
  const db = {
    delete: vi.fn(() => ({ where: revoke })),
    select: () => db, from: () => db, where: () => db,
    limit: vi.fn().mockResolvedValueOnce([{ id: 'owner', status: 'active' }])
      .mockResolvedValueOnce(existing ? [{ id: 'credential' }] : []),
    update: () => db, set: () => db, returning: write,
    insert: () => db, values: write,
  };
  const sendMail = vi.fn().mockResolvedValue({ rejected: [] });
  const mailer = new EmailService();
  vi.spyOn(mailer as any, 'getTransporter').mockReturnValue({ sendMail });
  const auth = new AuthService({ db } as any, {} as any, mailer);
  const verify = vi.spyOn(auth as any, 'verifyOtpRecord').mockResolvedValue(undefined);
  const reset = () => auth.resetPasswordWithOtp('Owner@example.invalid', '012345', 'mock-password');
  return { write, sendMail, verify, reset, db, revoke };
}

it.each([true,false])('confirms a committed reset once, existing credential %s', async existing => {
  const { reset, write, sendMail, db, revoke } = fixture(existing);
  await expect(reset()).resolves.toEqual({ ok:true });
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(db.delete).toHaveBeenCalledWith(sessions);
  expect(revoke).toHaveBeenCalledTimes(1);
  expect(write.mock.invocationCallOrder[0]).toBeLessThan(revoke.mock.invocationCallOrder[0]);
  expect(revoke.mock.invocationCallOrder[0]).toBeLessThan(sendMail.mock.invocationCallOrder[0]);
  const message = sendMail.mock.calls[0][0];
  expect(message.to).toBe('owner@example.invalid');
  for (const body of [message.html, message.text]) {
    expect(body).toContain('Your Taptch password was reset');
    expect(body).toContain('support@taptch.com');
    expect(body).not.toMatch(/012345|mock-password/);
  }
});

it('does not notify for an invalid code or an unsuccessful update', async () => {
  const { reset, verify, write, sendMail, revoke } = fixture();
  verify.mockRejectedValueOnce(new Error('Invalid code'));
  await expect(reset()).rejects.toThrow('Invalid code');
  expect(write).not.toHaveBeenCalled();
  write.mockResolvedValueOnce([]);
  await expect(reset()).rejects.toThrow('Unable to reset');
  expect(sendMail).not.toHaveBeenCalled();
  expect(revoke).not.toHaveBeenCalled();
});

it('keeps a successful reset successful when mail delivery fails', async () => {
  const { reset, sendMail } = fixture();
  sendMail.mockRejectedValueOnce(new Error('SMTP unavailable'));
  await expect(reset()).resolves.toEqual({ ok:true });
});
