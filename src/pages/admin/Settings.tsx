import { useI18n } from '../../i18n';
import { ChangePasswordCard } from './ChangePassword';

/** The administrator's own settings (owner, 2026-11-29): for now, the card that changes their password. */
export function Settings() {
  const { t } = useI18n();
  return (
    <div className="stack">
      <h1>{t('admin.nav.settings')}</h1>
      <ChangePasswordCard />
    </div>
  );
}
