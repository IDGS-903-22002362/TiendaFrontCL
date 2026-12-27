"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import type { Partida } from "@/lib/api/eventos";
import { formatearFechaLeon } from "@/lib/eventos/fechas";
import {
    formatearDuracion,
    formatearNumero,
    motivoLabel,
} from "@/lib/eventos/presentacion";
import { PartidaBadge } from "./insignias";
import { RevisionDialog } from "./revision-dialog";
import { TablaPaginada } from "./tabla-paginada";
import type { ListaCursor } from "./use-lista-cursor";

type PartidasTablaProps = {
    id: string;
    eventoId: string;
    lista: ListaCursor<Partida>;
    /** La cola de revisión muestra los motivos en la tabla. */
    conMotivos?: boolean;
    sinPersona?: boolean;
    vacio: string;
    acciones?: ReactNode;
    onRevisada: () => void;
};

export function PartidasTabla({
    id,
    eventoId,
    lista,
    conMotivos,
    sinPersona,
    vacio,
    acciones,
    onRevisada,
}: PartidasTablaProps) {
    const [abierta, setAbierta] = useState<Partida | null>(null);

    return (
        <>
            <TablaPaginada
                id={id}
                lista={lista}
                nombres={["partida", "partidas"]}
                vacio={vacio}
                acciones={acciones}
                columnas={[
                    ...(sinPersona ? [] : [{ titulo: "Participante" }]),
                    { titulo: "Puntuación", className: "text-right" },
                    { titulo: "Nivel", className: "text-right" },
                    { titulo: "Inicio" },
                    ...(conMotivos ? [{ titulo: "Motivos" }] : [{ titulo: "Duración" }]),
                    { titulo: "Estado" },
                    { titulo: "Acciones", className: "text-right" },
                ]}
                fila={(partida) => (
                    <TableRow key={partida.id}>
                        {sinPersona ? null : (
                            <TableCell>
                                <Persona persona={partida} />
                            </TableCell>
                        )}
                        <TableCell className="text-right font-medium tabular-nums">
                            {formatearNumero(partida.puntuacion)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {formatearNumero(partida.nivel)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                            {formatearFechaLeon(partida.iniciadaEn)}
                        </TableCell>
                        {conMotivos ? (
                            <TableCell className="min-w-[220px]">
                                <ul className="space-y-1">
                                    {partida.validacion?.motivos.map((codigo) => (
                                        <li key={codigo}>{motivoLabel(codigo)}</li>
                                    ))}
                                </ul>
                            </TableCell>
                        ) : (
                            <TableCell className="whitespace-nowrap">
                                {formatearDuracion(partida.duracionClienteMs ?? partida.duracionServidorMs)}
                            </TableCell>
                        )}
                        <TableCell>
                            <PartidaBadge partida={partida} />
                        </TableCell>
                        <TableCell className="text-right">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 px-2"
                                onClick={() => setAbierta(partida)}
                            >
                                {partida.validacion?.estado === "sospechosa" ? "Revisar" : "Ver detalle"}
                            </Button>
                        </TableCell>
                    </TableRow>
                )}
            />
            <RevisionDialog
                eventoId={eventoId}
                partida={abierta}
                onClose={() => setAbierta(null)}
                onRevisada={onRevisada}
            />
        </>
    );
}

export function Persona({ persona }: { persona: { nombre: string; email: string; uid: string } }) {
    return (
        <span title={`UID: ${persona.uid}`}>
            <span className="block font-medium text-foreground">{persona.nombre || "Sin nombre"}</span>
            <span className="block text-xs text-muted-foreground">
                {persona.email || persona.uid}
            </span>
        </span>
    );
}
