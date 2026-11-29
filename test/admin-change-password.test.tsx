import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n';

const change = vi.fn();
vi.mock('../src/auth/admin', async (orig) => ({ ...(await orig<typeof import('../src/auth/admin')>()), adminChangePassword: (...a: unknown[]) => change(...a) }));

import { Settings } from '../src/pages/admin/Settings';

/** An administrator changes their own password: a card in Settings (owner, 2026-11-29). */
describe('the console’s Change password card in Settings', () => {
  const page = () =>
    render(
      <I18nProvider>
        <Settings />
      </I18nProvider>,
    );

  it('Settings shows the card under its own heading', () => {
    page();
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Change password' })).toBeTruthy();
  });

  it('has three password fields, each with the eye that shows what was typed', async () => {
    page();
    const eyes = screen.getAllByRole('button', { name: 'Show password' });
    expect(eyes).toHaveLength(3);
    const current = screen.getByLabelText('Current password') as HTMLInputElement;
    expect(current.type).toBe('password');
    await userEvent.click(eyes[0]!);
    expect(current.type).toBe('text');
  });

  it('says what to correct and sends nothing for a short or mismatched new password', async () => {
    page();
    await userEvent.type(screen.getByLabelText('Current password'), 'old-password-123');
    await userEvent.type(screen.getByLabelText(/Your new password/), 'short');
    await userEvent.type(screen.getByLabelText('The same password again'), 'other');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByText('The two passwords are not the same.')).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
  });
});
