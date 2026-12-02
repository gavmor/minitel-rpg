import { Onboarding007 } from './rfc-007';
import { Onboarding008 } from './rfc-008';
import { Onboarding009 } from './rfc-009';
import type { OnboardingTrackId, OnboardingTrackProps } from './types';

export {
  type OnboardingTrackId,
  type OnboardingTrackProps,
  onboardingFromLocation,
} from './types';

export function OnboardingTrack({
  track,
  ...props
}: OnboardingTrackProps & { track: OnboardingTrackId }) {
  switch (track) {
    case '007':
      return <Onboarding007 {...props} />;
    case '008':
      return <Onboarding008 {...props} />;
    case '009':
      return <Onboarding009 {...props} />;
  }
}
