import { t } from '../i18n';
import { Field } from './Field';
import { COL } from './layout';

export interface DialerProps {
  row: number;
  col?: number;
  size?: number;
  value: string;
  onChange: (value: string) => void;
  touchUp?: number;
  touchDown?: number;
  autoFocus?: boolean;
}

/**
 * Reusable Teletel code dialer (`3611` / `3615` + service code).
 *
 * Mounted on the Home Terminal (`INBOX_CHECK`) and on the `3615 Kiosque`
 * screen so dialing a service is always a real terminal input rather than a
 * menu stub.
 */
export function Dialer({
  row,
  col = COL.TEXT,
  size = 16,
  value,
  onChange,
  touchUp = 1,
  touchDown = 1,
  autoFocus = false,
}: DialerProps) {
  return (
    <Field
      label={t('aria.zone.kiosqueCode')}
      size={size}
      row={row}
      col={col}
      value={value}
      onChange={onChange}
      touchUp={touchUp}
      touchDown={touchDown}
      autoFocus={autoFocus}
    />
  );
}
