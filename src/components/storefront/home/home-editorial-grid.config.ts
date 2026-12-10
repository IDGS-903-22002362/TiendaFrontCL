import type { StaticImageData } from "next/image";
// Imports estáticos: Next les pone hash de contenido (caché inmutable) y genera en el
// build el placeholder borroso que se ve mientras llega la foto optimizada.
import gatoImage from "../../../../public/home/gato.jpeg";
import zamImage from "../../../../public/home/zam.jpeg";
import pauImage from "../../../../public/home/pau.jpeg";
import patoImage from "../../../../public/home/pato.jpeg";

export type HomeEditorialGridTile = {
  id: string;
  eyebrow: string;
  title: string;
  href: string;
  ctaLabel: string;
  imageSrc: StaticImageData;
  imageAlt: string;
};

/**
 * Para cambiar la foto de un tile: reemplaza el archivo en public/home/ (o importa otro)
 * y actualiza `imageSrc`.
 */
export const HOME_EDITORIAL_GRID_TILES: HomeEditorialGridTile[] = [
  {
    id: "ofertas",
    eyebrow: "Rebajas",
    title: "Ofertas",
    href: "/products?onlyOffers=true",
    ctaLabel: "Comprar",
    imageSrc: gatoImage,
    imageAlt: "Producto Club León en oferta",
  },
  {
    id: "populares",
    eyebrow: "Alta demanda",
    title: "Populares",
    href: "/products?sort=populares",
    ctaLabel: "Ver más",
    imageSrc: zamImage,
    imageAlt: "Playera Club León popular",
  },
  {
    id: "mas-comprados",
    eyebrow: "Top ventas",
    title: "Más comprados",
    href: "/products?sort=mas_comprados",
    ctaLabel: "Ver más",
    imageSrc: pauImage,
    imageAlt: "Producto Club León más comprado",
  },
  {
    id: "novedades",
    eyebrow: "Recién llegados",
    title: "Novedades",
    href: "/products?sort=recientes",
    ctaLabel: "Ver más",
    imageSrc: patoImage,
    imageAlt: "Nueva colección Club León",
  },
];
