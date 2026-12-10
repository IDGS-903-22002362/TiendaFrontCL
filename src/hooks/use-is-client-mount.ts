"use client";

import { useState, useSyncExternalStore } from "react";

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * `true` solo si el componente se montó en el cliente después de la hidratación
 * (navegación, contenido cargado con fetch, imágenes montadas al hacer hover...).
 *
 * Durante SSR e hidratación devuelve `false`, así que el HTML coincide con el del
 * servidor. Sirve para animar la entrada de una imagen sin ocultar las que ya
 * venían en el HTML: esas pueden terminar de cargar antes de que React hidrate y
 * no deben quedar invisibles esperando al JavaScript.
 */
export function useIsClientMount(): boolean {
  const isClientRender = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot,
  );
  // Se congela el valor del primer render: una imagen hidratada no pasa después a
  // modo "fade" cuando React vuelve a renderizar con el snapshot del cliente.
  const [isClientMount] = useState(isClientRender);
  return isClientMount;
}
