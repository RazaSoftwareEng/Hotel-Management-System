import { Link } from 'react-router';
import { APP_NAME, APP_SHORT } from '../lib/config';

export function Logo({ to = '/', subtitle = APP_NAME }: { to?: string; subtitle?: string }) {
  return (
    <Link to={to} className="logo" aria-label={`${APP_SHORT} — ${APP_NAME}, home`}>
      <span className="logo__mark" aria-hidden="true">
        {APP_SHORT}
      </span>
      <span className="logo__text">
        {APP_SHORT}
        <small>{subtitle}</small>
      </span>
    </Link>
  );
}
