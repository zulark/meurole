import { currentLegalVersions } from '@meurole/contracts';
import { api, unwrap } from './api';

export function recordLegalAcceptance(marketing: boolean) {
  return unwrap(
    api.POST('/v1/me/consents', {
      body: {
        source: 'mobile',
        items: [
          { purpose: 'terms_of_use', version: currentLegalVersions.termsOfUse, granted: true },
          {
            purpose: 'privacy_policy',
            version: currentLegalVersions.privacyPolicy,
            granted: true,
          },
          { purpose: 'marketing', version: currentLegalVersions.privacyPolicy, granted: marketing },
        ],
      },
    }),
  );
}

export function recordMarketingConsent(granted: boolean) {
  return unwrap(
    api.POST('/v1/me/consents', {
      body: {
        source: 'mobile',
        items: [{ purpose: 'marketing', version: currentLegalVersions.privacyPolicy, granted }],
      },
    }),
  );
}
