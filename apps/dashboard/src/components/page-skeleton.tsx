export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-4">
      <div className="h-10 w-72 animate-pulse rounded-xl bg-areia" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-cracha bg-areia" />
        <div className="h-24 animate-pulse rounded-cracha bg-areia" />
        <div className="h-24 animate-pulse rounded-cracha bg-areia" />
      </div>
      <div className="h-64 animate-pulse rounded-cracha bg-areia" />
    </div>
  );
}
