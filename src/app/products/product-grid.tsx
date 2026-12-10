"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/product/product-card";
import { EmptyState } from "@/components/storefront/shared/empty-state";
import { ProductGridSkeleton } from "@/components/storefront/catalog/product-grid-skeleton";
import {
  calcularPreciosOfertasPublicas,
  hasActiveOfferFromPricing,
  hasValidSalePrice,
  type ProductOfferPricing,
} from "@/lib/ofertas-public";
import { isOfertasCatalogSort } from "@/lib/api/storefront";
import type { Product } from "@/lib/types";

type ProductGridProps = {
  products: Product[];
  offerPricing?: Record<string, ProductOfferPricing>;
};

function isProductSoldOut(product: Product): boolean {
  const stock = product.stockTotal ?? product.stock;

  return typeof stock === "number" && stock <= 0;
}

function productHasActiveOfferFromCatalog(product: Product) {
  const originalPrice = Number(product.price || 0);
  const salePrice = Number(product.salePrice || 0);

  return (
    !isProductSoldOut(product) &&
    originalPrice > 0 &&
    salePrice > 0 &&
    salePrice < originalPrice
  );
}

function productHasActiveOffer(
  product: Product,
  pricingOferta?: ProductOfferPricing,
) {
  if (hasActiveOfferFromPricing(product, pricingOferta)) {
    return true;
  }

  return productHasActiveOfferFromCatalog(product);
}

function getProductsNeedingOfferPricing(
  products: Product[],
  pricing: Record<string, ProductOfferPricing>,
) {
  return products.filter((product) => {
    if (pricing[product.id]) {
      return false;
    }

    if (hasValidSalePrice(product)) {
      return false;
    }

    return true;
  });
}

export function ProductGrid({ products, offerPricing = {} }: ProductGridProps) {
  const searchParams = useSearchParams();

  const mostrarSoloOfertas =
    isOfertasCatalogSort(searchParams.get("sort")) ||
    searchParams.get("tag") === "sale" ||
    searchParams.get("onlyOffers") === "true";

  const [localPricing, setLocalPricing] = useState<
    Record<string, ProductOfferPricing>
  >({});
  const localPricingRef = useRef(localPricing);
  localPricingRef.current = localPricing;

  const [isLoadingOffers, setIsLoadingOffers] = useState(
    () =>
      mostrarSoloOfertas &&
      products.length > 0 &&
      !products.some((product) => productHasActiveOfferFromCatalog(product)) &&
      getProductsNeedingOfferPricing(products, offerPricing).length > 0,
  );

  const productIdsKey = useMemo(() => {
    return products.map((product) => product.id).join("|");
  }, [products]);

  useEffect(() => {
    let cancelled = false;

    async function cargarOfertas() {
      if (products.length === 0) {
        setIsLoadingOffers(false);
        return;
      }

      const knownPricing = {
        ...localPricingRef.current,
        ...offerPricing,
      };
      const missingProducts = getProductsNeedingOfferPricing(
        products,
        knownPricing,
      );

      if (missingProducts.length === 0) {
        setIsLoadingOffers(false);
        return;
      }

      try {
        if (mostrarSoloOfertas) {
          setIsLoadingOffers(true);
        }

        const items = missingProducts.map((product) => ({
          productoId: product.id,
          cantidad: 1,
        }));

        const precios = await calcularPreciosOfertasPublicas(items);

        if (!cancelled) {
          setLocalPricing((current) => {
            const next = { ...current, ...precios };
            localPricingRef.current = next;
            return next;
          });
        }
      } catch (error) {
        console.error("Error cargando precios de ofertas:", error);
      } finally {
        if (!cancelled) {
          setIsLoadingOffers(false);
        }
      }
    }

    cargarOfertas();

    return () => {
      cancelled = true;
    };
  }, [mostrarSoloOfertas, offerPricing, productIdsKey, products]);

  const mergedPricingOfertas = useMemo(
    () => ({ ...localPricing, ...offerPricing }),
    [localPricing, offerPricing],
  );

  const productsToRender = useMemo(() => {
    if (!mostrarSoloOfertas) {
      return products;
    }

    if (products.some((product) => productHasActiveOfferFromCatalog(product))) {
      return products.filter((product) =>
        productHasActiveOffer(product, mergedPricingOfertas[product.id]),
      );
    }

    return products;
  }, [products, mergedPricingOfertas, mostrarSoloOfertas]);

  if (products.length === 0) {
    return (
      <EmptyState
        title="Sin resultados"
        description="Prueba con otra combinación de filtros o vuelve al catálogo completo."
        ctaLabel="Volver al catálogo"
      />
    );
  }

  if (mostrarSoloOfertas && isLoadingOffers) {
    return (
      <div role="status" aria-live="polite">
        <span className="sr-only">Cargando ofertas disponibles…</span>
        <ProductGridSkeleton />
      </div>
    );
  }

  if (productsToRender.length === 0) {
    return (
      <EmptyState
        title="Sin ofertas disponibles"
        description="Por ahora no hay productos con descuentos activos."
        ctaLabel="Volver al catálogo"
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4 xl:gap-x-6 xl:gap-y-10">
      {productsToRender.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          pricingOferta={mergedPricingOfertas[product.id]}
          // Primera fila (4 columnas en escritorio): es lo primero que ve el usuario.
          priority={index < 4}
        />
      ))}
    </div>
  );
}
