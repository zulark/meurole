export function Wordmark({ size = 'medium' }: { size?: 'medium' | 'large' }) {
  const sizeClass = size === 'large' ? 'text-5xl' : 'text-xl';
  return (
    <span className={`font-display font-extrabold tracking-apertado ${sizeClass}`}>
      meurolê<span className="text-holofote">.</span>
    </span>
  );
}
