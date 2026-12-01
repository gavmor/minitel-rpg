/**
 * Generic reusable form frame (RFC-001 <PageFrame> form slot + RFC-004 Gesture lifetime).
 *
 * Replaces one-off draft signals in `src/ui/state.ts` with a generic,
 * page-scoped draft buffer: mounting a form creates its draft signals, and
 * unmounting or cancelling resets them automatically.
 */
import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';

import { Field } from '../Field';
import { COL, ROW } from '../layout';

export interface FormFieldSpec {
  readonly key: string;
  readonly label: string;
  readonly size: number;
  readonly row: number;
  readonly col?: number;
  readonly touchUp?: number;
  readonly touchDown?: number;
  readonly autoFocus?: boolean;
}

export interface FormFrameProps {
  /** Stable form identity; changing it resets the Gesture draft buffer. */
  formKey: string;
  fields: readonly FormFieldSpec[];
  /** Exposes current draft values to the enclosing `<ActCommit>` / `ENVOI` handler. */
  onDraftChange: (values: Record<string, string>) => void;
}

/**
 * Generic 1-to-N field form overlay with automatic Gesture-lifetime cleanup.
 * Every field is constrained to `row <= ROW.FORM_FIELD_LIMIT` (row 8) so mobile
 * soft keyboards never cover active input zones.
 */
export function FormFrame({ formKey, fields, onDraftChange }: FormFrameProps) {
  const draft = useSignal<Record<string, string>>({});

  useEffect(() => {
    draft.value = {};
    onDraftChange({});
    return () => {
      onDraftChange({});
    };
  }, [formKey]);

  const setField = (key: string, value: string) => {
    const next = { ...draft.value, [key]: value };
    draft.value = next;
    onDraftChange(next);
  };

  return (
    <>
      {fields.map((f) => (
        <Field
          key={f.key}
          label={f.label}
          size={f.size}
          row={Math.min(f.row, ROW.FORM_FIELD_LIMIT)}
          col={f.col ?? COL.TEXT}
          value={draft.value[f.key] ?? ''}
          onChange={(v) => setField(f.key, v)}
          touchUp={f.touchUp ?? 2}
          touchDown={f.touchDown ?? 2}
          autoFocus={f.autoFocus}
        />
      ))}
    </>
  );
}
