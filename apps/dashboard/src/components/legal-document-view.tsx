import { formatLegalVersion, type LegalDocument } from '@meurole/brand';
import Link from 'next/link';
import { Wordmark } from '@/components/wordmark';

export function LegalDocumentView({ document }: { document: LegalDocument }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
      <Link href="/" aria-label="Voltar ao painel">
        <Wordmark />
      </Link>
      <header className="flex flex-col gap-3 border-b border-linha pb-8">
        <span className="font-mono text-xs font-semibold text-nevoa uppercase">
          Versão de {formatLegalVersion(document.version)}
        </span>
        <h1 className="font-display text-titulo leading-none font-extrabold tracking-apertado">
          {document.title}
        </h1>
        <p className="text-lg text-grafite-suave">{document.summary}</p>
      </header>
      {document.sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-extrabold tracking-apertado">
            {section.heading}
          </h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="leading-relaxed text-grafite-suave">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}
