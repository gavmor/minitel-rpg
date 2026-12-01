/**
 * Terminal-level status notice signal (RFC-004 Device scope).
 *
 * Form draft buffers no longer live here: each form mounts a `<FormFrame>`
 * (or `<Dialer>`) that owns its own local Gesture-lifetime draft signal and
 * resets automatically on unmount or `ANNULATION`.
 */
import { type Signal, signal } from '@preact/signals';

import type { TextRef } from '../i18n';

export interface UiState {
  /** Notice printed on the service row (row 0); null shows the active carrier. */
  message: Signal<TextRef | null>;
}

export function createUiState(): UiState {
  return {
    message: signal<TextRef | null>(null),
  };
}
