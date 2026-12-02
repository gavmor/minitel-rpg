import type { ServiceMode } from '../game';

export type OnboardingTrackId = '007' | '008' | '009';

export interface OnboardingTrackProps {
  baud: number | false;
  skipReveal: boolean;
  /** True while the `?` terminal info overlay is open; track pauses its own keys. */
  paused?: boolean;
  onToggleInfo: () => void;
  onCompleteOnboarding: () => void;
  /** Hand off seamlessly into the main game (e.g. BRIEFING stage 1 or LIVE). */
  onHandoff: (nextMode: ServiceMode, units?: number) => void;
}

export function onboardingFromLocation(
  search: string,
): OnboardingTrackId | undefined {
  const params = new URLSearchParams(search);
  const value = params.get('onboarding');
  if (value === '007' || value === '008' || value === '009') return value;
  return undefined;
}
