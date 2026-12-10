import Link from 'next/link';

const linkClasses = 'font-semibold text-holofote-escuro underline underline-offset-2';

export function LegalAcceptanceLabel() {
  return (
    <>
      Li e aceito os{' '}
      <Link href="/termos" target="_blank" className={linkClasses}>
        Termos de Uso
      </Link>{' '}
      e a{' '}
      <Link href="/privacidade" target="_blank" className={linkClasses}>
        Política de Privacidade
      </Link>
      .
    </>
  );
}
