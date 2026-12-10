import { Skeleton } from "@/components/ui/skeleton";
import { ProductGridSkeleton } from "@/components/storefront/catalog/product-grid-skeleton";

// Se muestra al instante al navegar al catálogo mientras el servidor consulta la API.
// Replica la estructura de ProductFilters (sidebar en xl + toolbar + grilla) para que
// el contenido real no salte al llegar.
export default function ProductsLoading() {
  return (
    <div className="container py-6 md:py-8 lg:py-10" role="status" aria-live="polite">
      <span className="sr-only">Cargando catálogo…</span>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-[minmax(260px,300px)_minmax(0,1fr)] xl:gap-8"
      >
        <aside className="hidden xl:block">
          <div className="border border-black/14 bg-white p-6">
            <Skeleton className="h-3 w-24 rounded-none" />
            <div className="mt-6 space-y-5">
              {Array.from({ length: 5 }, (_, index) => (
                <div
                  key={`filter-${index}`}
                  className="space-y-3 border-b border-black/8 pb-5 last:border-b-0"
                >
                  <Skeleton className="h-3 w-28 rounded-none" />
                  <Skeleton className="h-9 w-full rounded-none" />
                </div>
              ))}
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="border border-black/14 bg-white p-4 md:p-5">
            <Skeleton className="h-3 w-20 rounded-none" />
            <Skeleton className="mt-3 h-8 w-48 rounded-none md:h-9 md:w-64" />
            <div className="mt-4 flex gap-2 xl:hidden">
              <Skeleton className="h-11 flex-1 rounded-none" />
              <Skeleton className="h-11 flex-1 rounded-none" />
            </div>
          </div>

          <div className="mt-6">
            <ProductGridSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}
