import { privacyPolicy } from '@meurole/brand';
import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal-document-view';

export const metadata: Metadata = { title: privacyPolicy.title };

export default function PrivacyPolicyPage() {
  return <LegalDocumentView document={privacyPolicy} />;
}
