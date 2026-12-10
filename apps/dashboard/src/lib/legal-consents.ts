import 'server-only';
import { currentLegalVersions } from '@meurole/contracts';
import { getApi, request } from '@/lib/api';

export async function recordLegalAcceptance(marketing: boolean) {
  const api = await getApi();
  return request(
    api.POST('/v1/me/consents', {
      body: {
        source: 'dashboard',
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

export async function recordMarketingConsent(granted: boolean) {
  const api = await getApi();
  return request(
    api.POST('/v1/me/consents', {
      body: {
        source: 'dashboard',
        items: [{ purpose: 'marketing', version: currentLegalVersions.privacyPolicy, granted }],
      },
    }),
  );
}
