/**
 * UI-only state: the service-row message and the form fields.
 *
 * The game core owns everything that matters; what lives here is what a Minitel
 * would hold in the terminal itself — characters typed into a form zone that
 * have not been sent yet, and the last message printed on the service row.
 *
 * The message is a `TextRef`, not a sentence. Storing the rendered French
 * would freeze the row in whatever language it was in when the key was
 * pressed; storing what happened lets `serviceRow()` re-letter it on the next
 * render, which is what a language switch is.
 *
 * Created per App instance so tests can mount an isolated game.
 */
import { type Signal, signal } from '@preact/signals';

import type { TextRef } from '../i18n';

export interface UiState {
  /** Centered message on the service row (an aria-live region in StatusRow). */
  message: Signal<TextRef | null>;
  messageTo: Signal<string>;
  messageBody: Signal<string>;
  correctionBody: Signal<string>;
  interventionName: Signal<string>;
  interventionCode: Signal<string>;
  sweepstakesName: Signal<string>;
  kiosqueCode: Signal<string>;
  annuQuery: Signal<string>;
  serviceTarget: Signal<string>;
  serviceWhen: Signal<string>;
  /** Clear every form zone; called when a form is sent or abandoned. */
  resetForms(): void;
}

export function createUiState(): UiState {
  const state: UiState = {
    message: signal<TextRef | null>(null),
    messageTo: signal(''),
    messageBody: signal(''),
    correctionBody: signal(''),
    interventionName: signal(''),
    interventionCode: signal(''),
    sweepstakesName: signal(''),
    kiosqueCode: signal(''),
    annuQuery: signal(''),
    serviceTarget: signal(''),
    serviceWhen: signal(''),
    resetForms() {
      state.messageTo.value = '';
      state.messageBody.value = '';
      state.correctionBody.value = '';
      state.interventionName.value = '';
      state.interventionCode.value = '';
      state.sweepstakesName.value = '';
      state.kiosqueCode.value = '';
      state.annuQuery.value = '';
      state.serviceTarget.value = '';
      state.serviceWhen.value = '';
    },
  };
  return state;
}
