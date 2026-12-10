// Fora do arquivo 'use client' para poder ser chamada também em Server Components.
const buttonVariants = {
  primary: 'bg-holofote text-tinta hover:bg-holofote-escuro hover:text-cracha',
  secondary: 'bg-grafite text-camarim hover:bg-grafite-suave',
  quiet: 'bg-areia text-grafite hover:bg-linha',
  danger: 'bg-alerta-claro text-alerta hover:bg-alerta hover:text-cracha',
} as const;

export type ButtonVariant = keyof typeof buttonVariants;

export function buttonClasses(variant: ButtonVariant = 'primary') {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${buttonVariants[variant]}`;
}
