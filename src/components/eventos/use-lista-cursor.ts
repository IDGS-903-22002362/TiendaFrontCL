"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Pagina } from "@/lib/api/eventos";
import { mensajeErrorEvento } from "@/lib/eventos/presentacion";

type Estado<T> = {
    filas: T[];
    cursor: string | null;
    cargando: boolean;
    cargada: boolean;
    error: string | null;
};

/**
 * Lista del backend por cursor. `cargar` debe ser estable (useCallback): al cambiar
 * se vuelve a pedir desde el principio.
 */
export function useListaCursor<T>(
    cargar: (cursor?: string) => Promise<Pagina<T>>,
    clave: (fila: T) => string,
) {
    const [estado, setEstado] = useState<Estado<T>>({
        filas: [],
        cursor: null,
        cargando: true,
        cargada: false,
        error: null,
    });
    // Descarta respuestas de una consulta anterior.
    const turno = useRef(0);
    const ultimo = useRef<{ cursor: string | null; previas: T[] }>({ cursor: null, previas: [] });
    const claveRef = useRef(clave);
    claveRef.current = clave;

    const pedir = useCallback(
        async (cursor: string | null, previas: T[]) => {
            const mio = (turno.current += 1);
            ultimo.current = { cursor, previas };
            setEstado((actual) => ({ ...actual, cargando: true, error: null }));
            try {
                const pagina = await cargar(cursor ?? undefined);
                if (mio !== turno.current) return;
                // Si alguien cambia de lugar entre dos páginas, no aparece dos veces.
                const vistas = new Set(previas.map((fila) => claveRef.current(fila)));
                const nuevas = pagina.data.filter((fila) => !vistas.has(claveRef.current(fila)));
                setEstado({
                    filas: [...previas, ...nuevas],
                    cursor: pagina.cursor,
                    cargando: false,
                    cargada: true,
                    error: null,
                });
            } catch (error) {
                if (mio !== turno.current) return;
                setEstado((actual) => ({
                    ...actual,
                    cargando: false,
                    error: mensajeErrorEvento(error),
                }));
            }
        },
        [cargar],
    );

    const recargar = useCallback(() => pedir(null, []), [pedir]);

    useEffect(() => {
        // Es otra consulta: lo anterior ya no corresponde a lo que se pide.
        setEstado({ filas: [], cursor: null, cargando: true, cargada: false, error: null });
        void recargar();
        return () => {
            turno.current += 1;
        };
    }, [recargar]);

    const cargarMas = useCallback(() => {
        if (estado.cursor && !estado.cargando) void pedir(estado.cursor, estado.filas);
    }, [estado, pedir]);

    /** Repite la petición que falló, sea la primera página u otra. */
    const reintentar = () => void pedir(ultimo.current.cursor, ultimo.current.previas);

    return { ...estado, recargar, cargarMas, reintentar };
}

export type ListaCursor<T> = ReturnType<typeof useListaCursor<T>>;
