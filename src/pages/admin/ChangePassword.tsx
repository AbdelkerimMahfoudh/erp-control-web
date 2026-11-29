import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { adminChangePassword } from '../../auth/admin';
import { PasswordInput } from '../../components/PasswordInput';
import { ErrorNotice, Field, Notice } from '../../components/ui';
import { useI18n, type Key } from '../../i18n';
import { forgetStepUpWindow, useStepUp } from './useStepUp';

const ADMIN_PASSWORD_MIN = 12;

type PwField = 'current' | 'next' | 'again';

/** The server's refusals this form can say in words, by field; anything else is shown as an error notice. */
const REFUSALS: Record<string, { field: PwField; key: Key }> = {
  current_password_incorrect: { field: 'current', key: 'admin.password.problem.current' },
  password_too_short: { field: 'next', key: 'admin.invited.problem.password' },
  password_unchanged: { field: 'next', key: 'admin.password.problem.unchanged' },
};

/**
 * The signed-in administrator changes their own password: a small card in Settings (owner, 2026-11-29). A fresh code
 * from the authenticator is always asked first, then the current password and the new one twice. Every other session
 * of this administrator is signed out; this one stays. Every field has the eye that shows or hides what was typed.
 */
export function ChangePasswordCard() {
  const { t } = useI18n();
  const { ask, dialog } = useStepUp();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [problems, setProblems] = useState<Partial<Record<PwField, Key>>>({});
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setDone(false);
    setError(null);
    const found: Partial<Record<PwField, Key>> = {
      current: current ? undefined : 'admin.password.problem.currentMissing',
      next:
        next.length < ADMIN_PASSWORD_MIN
          ? 'admin.invited.problem.password'
          : next === current
            ? 'admin.password.problem.unchanged'
            : undefined,
      again: again === next ? undefined : 'admin.invited.problem.again',
    };
    setProblems(found);
    if (Object.values(found).some(Boolean)) return;
    if (!(await ask({ fresh: true }))) return;
    setBusy(true);
    try {
      await adminChangePassword(current, next);
      // The server closed the step-up window with the change; the next decision asks again.
      forgetStepUpWindow();
      setCurrent('');
      setNext('');
      setAgain('');
      setDone(true);
    } catch (err) {
      const refusal = err instanceof ApiError && err.code ? REFUSALS[err.code] : undefined;
      if (refusal) setProblems({ [refusal.field]: refusal.key });
      else setError(err);
    } finally {
      setBusy(false);
    }
  };

  const said = (k: PwField) => (problems[k] ? t(problems[k]!) : null);
  return (
    <section className="card stack" aria-labelledby="change-password-title">
      {dialog}
      <h2 id="change-password-title">{t('admin.password.title')}</h2>
      <p className="muted small">{t('admin.password.lead')}</p>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label={t('admin.password.current')} error={said('current')}>
          <PasswordInput
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            aria-invalid={problems.current ? true : undefined}
            maxLength={200}
          />
        </Field>
        <Field label={t('admin.invited.password')} hint={t('admin.invited.passwordHint')} error={said('next')}>
          <PasswordInput
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            aria-invalid={problems.next ? true : undefined}
            maxLength={200}
          />
        </Field>
        <Field label={t('admin.invited.again')} error={said('again')}>
          <PasswordInput
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            aria-invalid={problems.again ? true : undefined}
            maxLength={200}
          />
        </Field>
        {done ? <Notice tone="ok">{t('admin.password.done')}</Notice> : null}
        <ErrorNotice error={error} />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {t('admin.password.submit')}
        </button>
      </form>
    </section>
  );
}
