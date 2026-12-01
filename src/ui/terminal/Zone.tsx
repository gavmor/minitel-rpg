/**
 * Videotex input zone (`zone de saisie`) with automatic Gesture-lifetime cleanup.
 *
 * Replaces one-off draft signals in `src/ui/state.ts` with a generic,
 * page-scoped draft buffer: mounting a `<Zone>` creates its local `useSignal`
 * draft, and changing `formKey` or unmounting resets it automatically.
 */
import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';

import { Field } from '../Field';
import { COL, ROW } from '../layout';

export interface ZoneFieldSpec {
  readonly key: string;
  readonly label: string;
  readonly size: number;
  readonly row: number;
  readonly col?: number;
  readonly touchUp?: number;
  readonly touchDown?: number;
  readonly autoFocus?: boolean;
}

export interface ZoneProps {
  /** Stable form identity; changing it resets the Gesture draft buffer. */
  formKey: string;
  fields: readonly ZoneFieldSpec[];
  /** Exposes current draft values to the enclosing `ENVOI` commit handler. */
  onDraftChange: (values: Record<string, string>) => void;
}

/**
 * Generic 1-to-N Videotex input zone. Every field is clamped to
 * `row <= ROW.FORM_FIELD_LIMIT` (row 8) so mobile soft keyboards never cover
 * active input rows.
 */
export function Zone({ formKey, fields, onDraftChange }: ZoneProps) {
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
