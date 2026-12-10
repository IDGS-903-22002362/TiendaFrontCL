import { Skeleton } from "@/components/ui/skeleton";

// Respuesta inmediata al abrir un producto mientras el servidor trae sus datos.
// Misma estructura que ProductDetailsClient: galería (58%) + panel de compra (42%).
export default function ProductLoading() {
  return (
    <div className="storefront-frame py-5 md:py-8" role="status" aria-live="polite">
      <span className="sr-only">Cargando producto…</span>
      <div aria-hidden="true">
        <div className="mb-6 flex items-center gap-3">
          <Skeleton className="h-3 w-12 rounded-none" />
          <Skeleton className="h-3 w-16 rounded-none" />
          <Skeleton className="h-3 w-28 rounded-none" />
        </div>

        <div className="grid gap-8 lg:grid-cols-[58%_42%] xl:gap-10">
          <div className="min-w-0 lg:max-w-[760px]">
            <Skeleton className="aspect-[4/5] w-full rounded-[1.9rem] lg:hidden" />
            <div className="mt-3 flex gap-2 lg:hidden">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={`thumb-${index}`} className="h-16 w-16 rounded-2xl" />
              ))}
            </div>
            <div className="hidden grid-cols-2 gap-3 lg:grid xl:gap-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton
                  key={`tile-${index}`}
                  className="aspect-[4/5] min-h-[332px] w-full rounded-[1.9rem]"
                />
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <Skeleton className="h-3 w-24 rounded-none" />
              <Skeleton className="mt-4 h-9 w-4/5 rounded-none md:h-11" />
              <Skeleton className="mt-3 h-9 w-2/5 rounded-none md:h-11" />
              <Skeleton className="mt-5 h-8 w-36 rounded-none" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-11/12 rounded-none" />
              <Skeleton className="h-4 w-3/5 rounded-none" />
            </div>
            <div>
              <Skeleton className="mb-3 h-6 w-24 rounded-none" />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Array.from({ length: 6 }, (_, index) => (
                  <Skeleton key={`size-${index}`} className="h-12 rounded-[1rem]" />
                ))}
              </div>
            </div>
            <Skeleton className="h-[52px] w-full rounded-[1rem] lg:h-[56px]" />
            <Skeleton className="h-[52px] w-full rounded-[1rem] lg:h-[56px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
