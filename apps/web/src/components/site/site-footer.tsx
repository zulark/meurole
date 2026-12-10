import Link from 'next/link';
import { Wordmark } from '@/components/wordmark';

export function SiteFooter() {
  return (
    <footer className="mt-20 overflow-hidden border-t border-linha bg-cracha">
      <div className="largura-site grid  gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div className="flex flex-col gap-2">
          <Wordmark />
          <p className="text-sm text-nevoa">Ingressos para shows, festas, teatro e muito mais.</p>
        </div>
        <nav aria-label="Para você" className="flex flex-col gap-2 text-sm">
          <span className="font-semibold">Para você</span>
          <Link href="/eventos" className="text-nevoa hover:text-grafite">
            Todos os eventos
          </Link>
          <Link href="/ingressos" className="text-nevoa hover:text-grafite">
            Meus ingressos
          </Link>
          <Link href="/favoritos" className="text-nevoa hover:text-grafite">
            Favoritos
          </Link>
          <Link href="/clube" className="text-nevoa hover:text-grafite">
            Clube Rolezeiro
          </Link>
        </nav>
        <nav aria-label="Institucional" className="flex flex-col gap-2 text-sm">
          <span className="font-semibold">Para empresas</span>
          <Link href="/entrar/empresa" className="text-nevoa hover:text-grafite">
            Vender ingressos
          </Link>
          <Link href="/termos" className="text-nevoa hover:text-grafite">
            Termos de Uso
          </Link>
          <Link href="/privacidade" className="text-nevoa hover:text-grafite">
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
