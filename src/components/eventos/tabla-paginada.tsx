"use client";

import { type ReactNode, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import type { ListaCursor } from "./use-lista-cursor";

const FILAS_POR_PAGINA = 20;
const ESPERA_BUSQUEDA_MS = 350;

type TablaPaginadaProps<T> = {
    id: string;
    lista: ListaCursor<T>;
    columnas: Array<{ titulo: string; className?: string }>;
    fila: (item: T) => ReactNode;
    /** Singular y plural de lo que se lista. */
    nombres: [string, string];
    vacio: string;
    /** Búsqueda ya aplicada a la lista. */
    busqueda?: string;
    /** Si se indica, muestra el buscador. Recibe el texto cuando se deja de escribir. */
    onBuscar?: (busqueda: string) => void;
    acciones?: ReactNode;
};

export function TablaPaginada<T>({
    id,
    lista,
    columnas,
    fila,
    nombres,
    vacio,
    busqueda = "",
    onBuscar,
    acciones,
}: TablaPaginadaProps<T>) {
    const [texto, setTexto] = useState(busqueda);
    const [pagina, setPagina] = useState(1);
    const { filas, cursor, cargando, error, cargarMas, reintentar } = lista;
    const termino = texto.trim();

    const paginas = Math.max(1, Math.ceil(filas.length / FILAS_POR_PAGINA));
    const actual = Math.min(pagina, paginas);
    const inicio = (actual - 1) * FILAS_POR_PAGINA;
    const enPagina = filas.slice(inicio, inicio + FILAS_POR_PAGINA);

    useEffect(() => {
        if (!onBuscar || termino === busqueda) return;
        const espera = setTimeout(() => {
            setPagina(1);
            onBuscar(termino);
        }, ESPERA_BUSQUEDA_MS);
        return () => clearTimeout(espera);
    }, [busqueda, onBuscar, termino]);

    const siguiente = () => {
        if (actual === paginas && cursor) cargarMas();
        setPagina(actual + 1);
    };
    const total = `${filas.length.toLocaleString("es-MX")}${cursor ? "+" : ""}`;

    return (
        <div className="space-y-4">
            {onBuscar || acciones ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    {onBuscar ? (
                        <div className="w-full space-y-1 sm:max-w-sm">
                            <Label htmlFor={`${id}-busqueda`} className="text-xs">
                                Buscar participante
                            </Label>
                            <Input
                                id={`${id}-busqueda`}
                                placeholder="Nombre, correo o UID"
                                maxLength={120}
                                value={texto}
                                onChange={(event) => setTexto(event.target.value)}
                            />
                        </div>
                    ) : (
                        <span />
                    )}
                    {acciones}
                </div>
            ) : null}

            <div className="rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            {columnas.map((columna) => (
                                <TableHead key={columna.titulo} className={columna.className}>
                                    {columna.titulo}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {enPagina.length > 0 ? (
                            enPagina.map(fila)
                        ) : (
                            <TableRow>
                                <TableCell
                                    colSpan={columnas.length}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    {error
                                        ? "No se pudo cargar la información."
                                        : cargando
                                          ? "Cargando..."
                                          : busqueda
                                            ? "Nadie coincide con la búsqueda."
                                            : vacio}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>

                {error ? (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 border-t p-4"
                    >
                        <p className="text-sm text-destructive">{error}</p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={reintentar}
                        >
                            Reintentar
                        </Button>
                    </div>
                ) : null}

                {filas.length > 0 ? (
                    <div className="flex flex-col items-center justify-between gap-4 border-t p-4 sm:flex-row">
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                            Mostrando {inicio + 1} - {inicio + enPagina.length} de {total}{" "}
                            {filas.length === 1 && !cursor ? nombres[0] : nombres[1]}
                        </p>
                        {paginas > 1 || cursor ? (
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPagina(actual - 1)}
                                    disabled={actual === 1}
                                >
                                    <ChevronLeft className="mr-1 h-4 w-4" /> Anterior
                                </Button>
                                <span className="text-sm text-muted-foreground">Página {actual}</span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={siguiente}
                                    disabled={cargando || (actual === paginas && !cursor)}
                                >
                                    Siguiente <ChevronRight className="ml-1 h-4 w-4" />
                                </Button>
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
