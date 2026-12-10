import { termsOfUse } from '@meurole/brand';
import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal-document-view';

export const metadata: Metadata = { title: termsOfUse.title };

export default function TermsOfUsePage() {
  return <LegalDocumentView document={termsOfUse} />;
}
