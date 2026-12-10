export function CatalogSkeleton() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 sm:px-8" aria-busy="true">
      <div className="h-12 w-2/3 animate-pulse rounded-xl bg-areia" />
      <div className="h-20 animate-pulse rounded-2xl bg-areia" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="aspect-[4/5] animate-pulse rounded-cracha bg-areia" />
        ))}
      </div>
    </div>
  );
}
