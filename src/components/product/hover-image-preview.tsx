"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { useIsClientMount } from "@/hooks/use-is-client-mount";
import { cn } from "@/lib/utils";

type HoverImagePreviewProps = {
  images: string[];
  alt: string;
  sizes: string;
  className?: string;
  imageClassName?: string;
  overlay?: ReactNode;
  intervalMs?: number;
  /** Tarjetas visibles al cargar (primera fila): la foto principal se precarga con prioridad alta. */
  priority?: boolean;
};

const FALLBACK_IMAGE = "/images/leon.png";

function uniqueImages(images: string[]) {
  const seen = new Set<string>();

  return images.filter((image) => {
    const normalized = image.trim();

    if (!normalized || seen.has(normalized)) {
      return false;
    }

    seen.add(normalized);
    return true;
  });
}

export function HoverImagePreview({
  images,
  alt,
  sizes,
  className,
  imageClassName,
  overlay,
  intervalMs = 1450,
  priority = false,
}: HoverImagePreviewProps) {
  const normalizedImages = useMemo(() => {
    const unique = uniqueImages(images);
    return unique.length > 0 ? unique : [FALLBACK_IMAGE];
  }, [images]);
  const imagesKey = normalizedImages.join("\n");
  // Tarjetas montadas tras hidratar (rails cargados con fetch, filtros, navegación):
  // la foto entra con fade en lugar de pintarse de golpe.
  const fadeIn = useIsClientMount();

  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [canHover, setCanHover] = useState(false);
  const [instantSwap, setInstantSwap] = useState(false);
  // Las fotos secundarias solo se montan (y descargan) al primer hover. Antes todas se
  // pedían al cargar: estaban apiladas en la misma posición, así que `loading="lazy"`
  // no las frenaba y cada tarjeta bajaba 3–5 imágenes para mostrar una.
  const [secondaryMounted, setSecondaryMounted] = useState(false);
  const [awaitingFirstSwap, setAwaitingFirstSwap] = useState(false);
  const [loadedIndexes, setLoadedIndexes] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const loadedIndexesRef = useRef(loadedIndexes);

  // Reinicio al cambiar de producto. Se ajusta durante el render (no en un efecto)
  // porque el onLoad de una imagen ya cacheada puede llegar antes que los efectos.
  const [trackedImagesKey, setTrackedImagesKey] = useState(imagesKey);
  if (trackedImagesKey !== imagesKey) {
    setTrackedImagesKey(imagesKey);
    setActiveIndex(0);
    setIsHovering(false);
    setInstantSwap(false);
    setSecondaryMounted(false);
    setAwaitingFirstSwap(false);
    setLoadedIndexes(new Set());
  }

  useEffect(() => {
    loadedIndexesRef.current = loadedIndexes;
  }, [loadedIndexes]);

  useEffect(() => {
    const mediaQuery =
      typeof window !== "undefined"
        ? window.matchMedia("(hover: hover) and (pointer: fine)")
        : null;

    if (!mediaQuery) {
      return;
    }

    const sync = () => setCanHover(mediaQuery.matches);
    sync();
    mediaQuery.addEventListener("change", sync);

    return () => mediaQuery.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!instantSwap) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      setInstantSwap(false);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [instantSwap]);

  // Primer hover con la segunda foto aún descargando: se cambia (con fade) en cuanto
  // termina, si el cursor sigue encima. Mientras tanto se queda la foto principal.
  useEffect(() => {
    if (!awaitingFirstSwap || !isHovering || !loadedIndexes.has(1)) {
      return;
    }

    setAwaitingFirstSwap(false);
    setActiveIndex(1);
  }, [awaitingFirstSwap, isHovering, loadedIndexes]);

  useEffect(() => {
    if (
      !canHover ||
      !isHovering ||
      awaitingFirstSwap ||
      normalizedImages.length < 2
    ) {
      return;
    }

    const total = normalizedImages.length;
    const intervalId = window.setInterval(() => {
      setActiveIndex((current) => {
        // Solo se rota entre fotos ya cargadas para no mostrar un cuadro vacío.
        for (let step = 1; step < total; step += 1) {
          const candidate = (current + step) % total;

          if (candidate === 0 || loadedIndexesRef.current.has(candidate)) {
            return candidate;
          }
        }

        return current;
      });
    }, intervalMs);

    return () => window.clearInterval(intervalId);
  }, [awaitingFirstSwap, canHover, intervalMs, isHovering, normalizedImages]);

  const markLoaded = useCallback((index: number) => {
    setLoadedIndexes((current) => {
      if (current.has(index)) {
        return current;
      }

      const next = new Set(current);
      next.add(index);
      return next;
    });
  }, []);

  const handleMouseEnter = () => {
    if (!canHover || normalizedImages.length < 2) {
      return;
    }

    setSecondaryMounted(true);
    setIsHovering(true);

    if (loadedIndexes.has(1)) {
      setInstantSwap(true);
      setActiveIndex(1);
    } else {
      setAwaitingFirstSwap(true);
    }
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    setAwaitingFirstSwap(false);
    setInstantSwap(false);
    setActiveIndex(0);
  };

  const primaryPending = fadeIn && !loadedIndexes.has(0);

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[#f2f3ee]",
        className,
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {normalizedImages.map((image, index) => {
        const isPrimary = index === 0;

        if (!isPrimary && !secondaryMounted) {
          return null;
        }

        const isActive = index === activeIndex;
        const hideUntilLoaded = isPrimary && primaryPending;

        return (
          <div
            key={`${image}-${index}`}
            aria-hidden={!isActive}
            className={cn(
              "absolute inset-0 bg-[#f2f3ee] transition-opacity ease-out",
              instantSwap ? "duration-0" : "duration-500",
              isActive ? "opacity-100" : "opacity-0",
            )}
          >
            {hideUntilLoaded ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-pulse bg-black/[0.045]"
              />
            ) : null}
            <Image
              src={image}
              alt={alt}
              fill
              sizes={sizes}
              priority={isPrimary && priority}
              fetchPriority={isPrimary ? undefined : "low"}
              onLoad={() => markLoaded(index)}
              className={cn(
                "object-contain ease-out",
                instantSwap
                  ? "transition-none"
                  : "[transition:opacity_350ms_ease-out,transform_700ms_ease-out]",
                hideUntilLoaded ? "opacity-0" : "opacity-100",
                canHover && isHovering ? "scale-[1.02]" : "scale-100",
                imageClassName,
              )}
            />
          </div>
        );
      })}
      {overlay}
    </div>
  );
}
