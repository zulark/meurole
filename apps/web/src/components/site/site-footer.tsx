import Link from 'next/link';
import { Wordmark } from '@/components/wordmark';

const linkClasses = 'py-2.5 text-nevoa hover:text-grafite sm:py-0.5';

export function SiteFooter() {
  return (
    <footer className="mt-20 overflow-hidden border-t border-linha bg-cracha">
      <div className="largura-site grid grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div className="col-span-2 flex flex-col gap-2 sm:col-span-1">
          <Wordmark />
          <p className="text-sm text-nevoa">Ingressos para shows, festas, teatro e muito mais.</p>
        </div>
        <nav aria-label="Para você" className="flex flex-col text-sm sm:gap-2">
          <span className="pb-1 font-semibold sm:pb-0">Para você</span>
          <Link href="/eventos" className={linkClasses}>
            Todos os eventos
          </Link>
          <Link href="/clube" className={linkClasses}>
            Clube Rolezeiro
          </Link>
          <Link href="/ingressos" className={linkClasses}>
            Meus ingressos
          </Link>
          <Link href="/favoritos" className={linkClasses}>
            Favoritos
          </Link>
          <Link href="/clube" className="text-nevoa hover:text-grafite">
            Clube Rolezeiro
          </Link>
        </nav>
        <nav aria-label="Institucional" className="flex flex-col text-sm sm:gap-2">
          <span className="pb-1 font-semibold sm:pb-0">Para empresas</span>
          <Link href="/entrar/empresa" className={linkClasses}>
            Vender ingressos
          </Link>
          <Link href="/termos" className={linkClasses}>
            Termos de Uso
          </Link>
          <Link href="/privacidade" className={linkClasses}>
            Política de Privacidade
          </Link>
        </nav>
      </div>
      {/* A marca enorme cortada pela borda da página. */}
      <p
        className="pointer-events-none -mb-[0.22em] text-center font-display text-[24vw] leading-none font-extrabold tracking-apertado text-areia select-none lg:text-[17rem]"
        aria-hidden="true"
      >
        meurolê<span className="text-holofote">.</span>
      </p>
    </footer>
  );
}
