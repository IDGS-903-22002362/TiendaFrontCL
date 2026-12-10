// Conversión de banners activos a slides del hero. Sin "use client": la usa la home
// en el servidor (para mandar el hero ya armado en el HTML) y HeroEditorial en el
// cliente como respaldo.
import type { Banner, BannerContentConfig } from "@/lib/ai/types";
import type { Product } from "@/lib/types";

export const IMAGE_AUTOPLAY_FALLBACK_MS = 5000;

export type HeroSlide = {
  id: string;
  type: "video" | "image";
  src: string;               // URL del video o imagen
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  secondaryCtaText: string;
  secondaryCtaLink: string;
  poster?: string;           // solo para video (imagen de poster)
  alt?: string;
  autoPlayDurationMs?: number;
};

export type ActiveBannerItem = {
  banner: Banner;
  products?: Product[];
};

/**
 * Genera URL dinámica basada en contentConfig del banner
 * Mapea tipos de contenido a parámetros de query para /products
 * Si es un solo producto, redirije directamente a /products/[productId]
 */
function generateProductsUrlFromBannerConfig(
  config: BannerContentConfig,
  activeProducts: Product[] = [],
): string {
  const configRecord = config as unknown as Record<string, unknown>;

  const getStringValue = (keys: string[]): string => {
    for (const key of keys) {
      const value = configRecord[key];

      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }

      if (typeof value === "number" && Number.isFinite(value)) {
        return String(value);
      }
    }

    return "";
  };

  const getStringArrayValue = (keys: string[]): string[] => {
    for (const key of keys) {
      const value = configRecord[key];

      if (Array.isArray(value)) {
        return value
          .map((item) => String(item).trim())
          .filter(Boolean);
      }

      if (typeof value === "string" && value.trim()) {
        return value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }

    return [];
  };

  const getStringValueFromProducts = (keys: string[]): string => {
    for (const product of activeProducts) {
      const productRecord = product as unknown as Record<string, unknown>;

      for (const key of keys) {
        const value = productRecord[key];

        if (typeof value === "string" && value.trim()) {
          return value.trim();
        }

        if (typeof value === "number" && Number.isFinite(value)) {
          return String(value);
        }
      }
    }

    return "";
  };

  const ofertaId = getStringValue(["ofertaId", "idOferta"]);

  const productIds = [
    ...getStringArrayValue(["productIds", "productoIds", "productosIds"]),
    getStringValue(["productId", "productoId"]),
  ].filter(Boolean);

  const categoryIds = [
    ...getStringArrayValue(["categoryIds", "categoriaIds", "categoriasIds"]),
    getStringValue(["categoryId", "categoriaId"]),
  ].filter(Boolean);

  const lineIds = [
    ...getStringArrayValue(["lineIds", "lineaIds", "lineasIds"]),
    getStringValue(["lineId", "lineaId"]),
  ].filter(Boolean);

  const tallaIds = [
    ...getStringArrayValue(["sizeIds", "tallaIds", "tallasIds"]),
    getStringValue(["sizeId", "tallaId"]),
  ].filter(Boolean);

  const inferredCategoryFromProducts = getStringValueFromProducts([
    "categoryId",
    "categoriaId",
    "categorySlug",
    "categoriaSlug",
    "category",
    "categoria",
  ]);

  const inferredLineFromProducts = getStringValueFromProducts([
    "lineId",
    "lineaId",
    "lineSlug",
    "lineaSlug",
    "line",
    "linea",
  ]);

  const inferredTallaFromProducts = getStringValueFromProducts([
    "tallaId",
    "sizeId",
    "talla",
    "size",
  ]);

  const hasOfferContext = config.type === "oferta" || Boolean(ofertaId);

  // Si es un solo producto normal, ir directamente al detalle
  if (
    !hasOfferContext &&
    config.type === "productos" &&
    productIds.length === 1
  ) {
    return `/products/${productIds[0]}`;
  }

  const params = new URLSearchParams();

  // Si es una oferta, siempre mantener el contexto de ofertas
  if (hasOfferContext) {
    params.set("tag", "sale");
    params.set("onlyOffers", "true");
    params.set("onlyAvailable", "false");

    if (ofertaId) {
      params.set("ofertaId", ofertaId);
    }
  }

  switch (config.type) {
    case "categoria":
      if (categoryIds.length > 0) {
        params.set("category", categoryIds[0]);
      }
      break;

    case "linea":
      if (lineIds.length > 0) {
        params.set("line", lineIds[0]);
      }
      break;

    case "talla":
      if (tallaIds.length > 0) {
        params.set("talla", tallaIds[0]);
      }
      break;

    case "productos":
      if (productIds.length === 1) {
        return `/products/${productIds[0]}`;
      }

      if (productIds.length > 1) {
        params.set("ids", productIds.join(","));
      }
      break;

    case "novedades":
      params.set("sort", "newest");
      break;

    case "mas_vendidos":
      params.set("sort", "featured");
      break;

    case "oferta":
      break;

    default:
      break;
  }

  // Si el banner viene de una oferta seleccionada, también respetar su alcance
  // Ejemplo: oferta de Chamarras => /products?tag=sale&onlyOffers=true&category=...
  if (hasOfferContext) {
    if (!params.has("category")) {
      if (categoryIds.length > 0) {
        params.set("category", categoryIds[0]);
      } else if (inferredCategoryFromProducts) {
        params.set("category", inferredCategoryFromProducts);
      }
    }

    if (!params.has("line")) {
      if (lineIds.length > 0) {
        params.set("line", lineIds[0]);
      } else if (inferredLineFromProducts) {
        params.set("line", inferredLineFromProducts);
      }
    }

    if (!params.has("talla")) {
      if (tallaIds.length > 0) {
        params.set("talla", tallaIds[0]);
      } else if (inferredTallaFromProducts) {
        params.set("talla", inferredTallaFromProducts);
      }
    }

    if (!params.has("ids") && productIds.length > 1) {
      params.set("ids", productIds.join(","));
    }
  }

  if (config.limit && config.limit > 0) {
    params.set("limit", config.limit.toString());
  }

  const queryString = params.toString();
  return queryString ? `/products?${queryString}` : "/products";
}

// Función para mapear un banner individual (sin los productos)
function mapBannerToSlide(
  banner: Banner,
  activeProducts: Product[] = [],
): HeroSlide | null {
  const isVideo = !!banner.videoUrl?.trim();
  const src = isVideo ? banner.videoUrl! : banner.backgroundImage;

  // Si no hay ni imagen ni video, no podemos mostrar el slide
  if (!src) return null;

  const buttons = banner.buttons ?? [];
  const primary = buttons[0];
  const secondary = buttons[1];

  // Generar URL dinámica basada en contentConfig
  // Si el botón no tiene URL custom, usar la generada desde contentConfig
  const generatedCtaLink = generateProductsUrlFromBannerConfig(
    banner.contentConfig,
    activeProducts,
  );

  const shouldUseGeneratedOfferLink =
    banner.contentConfig.type === "oferta" || Boolean(banner.contentConfig.ofertaId);

  const ctaLink =
    shouldUseGeneratedOfferLink
      ? generatedCtaLink
      : primary?.url && primary.url !== "/" && primary.url.trim()
        ? primary.url
        : generatedCtaLink;

  const secondaryCtaLink = secondary?.url?.trim() || "";

  return {
    id: banner.id!,
    type: isVideo ? "video" : "image",
    src,
    title: banner.title,
    subtitle: banner.subtitle ?? "",
    //Nombre del botón principal o texto por defecto si no se configura en gestión.
    ctaText: primary?.text ?? "Ver más",
    ctaLink,
    secondaryCtaText: secondary?.text ?? "",
    secondaryCtaLink,
    poster: isVideo ? banner.backgroundImage : undefined,
    alt: banner.title,
    autoPlayDurationMs: isVideo ? undefined : IMAGE_AUTOPLAY_FALLBACK_MS,
  };
}

/** Banners activos → slides válidos ordenados por `order` del banner. */
export function buildHeroSlides(activeItems: ActiveBannerItem[]): HeroSlide[] {
  return activeItems
    .map((item) => mapBannerToSlide(item.banner, item.products ?? []))
    .filter((slide): slide is HeroSlide => slide !== null)
    .sort((a, b) => {
      // Encontrar el order original desde los banners (podría no estar en el slide)
      // Buscamos en activeItems el banner correspondiente para obtener order
      const orderA = activeItems.find((i) => i.banner.id === a.id)?.banner.order ?? 999;
      const orderB = activeItems.find((i) => i.banner.id === b.id)?.banner.order ?? 999;
      return orderA - orderB;
    });
}
