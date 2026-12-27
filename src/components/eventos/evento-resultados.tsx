"use client";

import { useCallback, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    eventosApi,
    type EventoUsuario,
    type Participante,
    type Partida,
    type RankingFila,
    type ValidacionEstado,
} from "@/lib/api/eventos";
import { formatearFechaLeon } from "@/lib/eventos/fechas";
import { VALIDACION_LABELS, formatearNumero } from "@/lib/eventos/presentacion";
import { HistorialDialog } from "./historial-dialog";
import { PartidasTabla, Persona } from "./partidas-tabla";
import { TablaPaginada } from "./tabla-paginada";
import { useListaCursor } from "./use-lista-cursor";

const clavePersona = (persona: EventoUsuario) => persona.uid;
const clavePartida = (partida: Partida) => partida.id;
const NUMERO = "text-right tabular-nums";

type EventoResultadosProps = { eventoId: string };

/** Ranking, participantes, revisión e historial de un evento. */
export function EventoResultados({ eventoId }: EventoResultadosProps) {
    const [filtro, setFiltro] = useState<ValidacionEstado | "todas">("todas");
    const [busquedaRanking, setBusquedaRanking] = useState("");
    const [busquedaParticipantes, setBusquedaParticipantes] = useState("");
    const [persona, setPersona] = useState<EventoUsuario | null>(null);

    const ranking = useListaCursor<RankingFila>(
        useCallback(
            (cursor?: string) => eventosApi.ranking(eventoId, busquedaRanking, cursor),
            [busquedaRanking, eventoId],
        ),
        clavePersona,
    );
    const participantes = useListaCursor<Participante>(
        useCallback(
            (cursor?: string) => eventosApi.participantes(eventoId, busquedaParticipantes, cursor),
            [busquedaParticipantes, eventoId],
        ),
        clavePersona,
    );
    const pendientes = useListaCursor<Partida>(
        useCallback(
            (cursor?: string) => eventosApi.partidas(eventoId, "sospechosa", cursor),
            [eventoId],
        ),
        clavePartida,
    );
    const partidas = useListaCursor<Partida>(
        useCallback(
            (cursor?: string) =>
                eventosApi.partidas(eventoId, filtro === "todas" ? undefined : filtro, cursor),
            [eventoId, filtro],
        ),
        clavePartida,
    );

    const actualizar = () => {
        [ranking, participantes, pendientes, partidas].forEach((lista) => void lista.recargar());
    };

    const verPartidas = (de: EventoUsuario) => (
        <Button variant="outline" size="sm" className="h-8 px-2" onClick={() => setPersona(de)}>
            Ver partidas
        </Button>
    );

    return (
        <>
            <Tabs defaultValue="ranking">
                <div className="flex items-center justify-between gap-3">
                    <TabsList className="h-auto max-w-full flex-wrap justify-start">
                        <TabsTrigger value="ranking">Ranking</TabsTrigger>
                        <TabsTrigger value="participantes">Participantes</TabsTrigger>
                        <TabsTrigger value="revision" className="gap-2">
                            Por revisar
                            {pendientes.filas.length > 0 ? (
                                <span className="rounded-full bg-destructive px-2 py-0.5 text-xs text-destructive-foreground">
                                    {pendientes.filas.length}
                                    {pendientes.cursor ? "+" : ""}
                                </span>
                            ) : null}
                        </TabsTrigger>
                        <TabsTrigger value="partidas">Historial</TabsTrigger>
                    </TabsList>
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={actualizar}
                        aria-label="Actualizar resultados"
                    >
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                </div>

                <TabsContent value="ranking" className="mt-4 space-y-3">
                    <p className="text-sm text-muted-foreground">
                        Cuenta la mejor partida válida de cada persona. Con la misma puntuación, va primero quien la
                        logró antes.
                    </p>
                    <TablaPaginada
                        id="ranking"
                        lista={ranking}
                        busqueda={busquedaRanking}
                        onBuscar={setBusquedaRanking}
                        nombres={["participante", "participantes"]}
                        vacio="Todavía no hay partidas válidas en este evento."
                        columnas={[
                            { titulo: "Posición" },
                            { titulo: "Nombre" },
                            { titulo: "Correo" },
                            { titulo: "Mejor puntuación", className: "text-right" },
                            { titulo: "Nivel", className: "text-right" },
                            { titulo: "Partidas", className: "text-right" },
                            { titulo: "Fecha del récord" },
                            { titulo: "Acciones", className: "text-right" },
                        ]}
                        fila={(fila) => (
                            <TableRow key={fila.uid}>
                                <TableCell className="whitespace-nowrap font-semibold text-foreground">
                                    {fila.posicion}
                                    {fila.empate ? (
                                        <Badge
                                            variant="outline"
                                            className="ml-2"
                                            title="Misma puntuación que otra persona. Decide quién la logró antes."
                                        >
                                            Empate
                                        </Badge>
                                    ) : null}
                                </TableCell>
                                <TableCell className="font-medium text-foreground" title={`UID: ${fila.uid}`}>
                                    {fila.nombre || "Sin nombre"}
                                </TableCell>
                                <TableCell>{fila.email || "Sin correo"}</TableCell>
                                <TableCell className={`${NUMERO} font-semibold text-foreground`}>
                                    {formatearNumero(fila.mejorPuntuacion)}
                                </TableCell>
                                <TableCell className={NUMERO}>{formatearNumero(fila.mejorNivel)}</TableCell>
                                <TableCell className={NUMERO}>{formatearNumero(fila.partidasTotales)}</TableCell>
                                <TableCell className="whitespace-nowrap">
                                    {formatearFechaLeon(fila.recordEn, true)}
                                </TableCell>
                                <TableCell className="text-right">{verPartidas(fila)}</TableCell>
                            </TableRow>
                        )}
                    />
                </TabsContent>

                <TabsContent value="participantes" className="mt-4 space-y-3">
                    <p className="text-sm text-muted-foreground">
                        Todas las personas que iniciaron al menos una partida, aunque no estén en el ranking.
                    </p>
                    <TablaPaginada
                        id="participantes"
                        lista={participantes}
                        busqueda={busquedaParticipantes}
                        onBuscar={setBusquedaParticipantes}
                        nombres={["participante", "participantes"]}
                        vacio="Todavía nadie ha participado en este evento."
                        columnas={[
                            { titulo: "Participante" },
                            { titulo: "Partidas", className: "text-right" },
                            { titulo: "Válidas", className: "text-right" },
                            { titulo: "Mejor puntuación", className: "text-right" },
                            { titulo: "Última partida" },
                            { titulo: "Ranking" },
                            { titulo: "Acciones", className: "text-right" },
                        ]}
                        fila={(fila) => (
                            <TableRow key={fila.uid}>
                                <TableCell>
                                    <Persona persona={fila} />
                                </TableCell>
                                <TableCell className={NUMERO}>{formatearNumero(fila.partidasTotales)}</TableCell>
                                <TableCell className={NUMERO}>{formatearNumero(fila.partidasValidas)}</TableCell>
                                <TableCell className={NUMERO}>{formatearNumero(fila.mejorPuntuacion)}</TableCell>
                                <TableCell className="whitespace-nowrap">
                                    {formatearFechaLeon(fila.ultimaPartidaEn)}
                                </TableCell>
                                <TableCell>
                                    <Badge
                                        variant={fila.excluido ? "destructive" : "outline"}
                                        className="whitespace-nowrap"
                                        title={fila.motivoExclusion ?? undefined}
                                    >
                                        {fila.excluido ? "Excluido" : fila.enRanking ? "Incluido" : "Sin marca válida"}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">{verPartidas(fila)}</TableCell>
                            </TableRow>
                        )}
                    />
                </TabsContent>

                <TabsContent value="revision" className="mt-4 space-y-3">
                    <p className="text-sm text-muted-foreground">
                        Estas partidas no cuentan en el ranking oficial hasta que las apruebes.
                    </p>
                    <PartidasTabla
                        id="revision"
                        eventoId={eventoId}
                        lista={pendientes}
                        conMotivos
                        vacio="No hay partidas pendientes de revisión."
                        onRevisada={actualizar}
                    />
                </TabsContent>

                <TabsContent value="partidas" className="mt-4 space-y-3">
                    <PartidasTabla
                        id="partidas"
                        eventoId={eventoId}
                        lista={partidas}
                        vacio="No hay partidas con este filtro."
                        onRevisada={actualizar}
                        acciones={
                            <Select
                                value={filtro}
                                onValueChange={(valor) => setFiltro(valor as ValidacionEstado | "todas")}
                            >
                                <SelectTrigger className="w-full sm:w-[220px]" aria-label="Filtrar partidas">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="todas">Todas las partidas</SelectItem>
                                    {Object.entries(VALIDACION_LABELS).map(([valor, etiqueta]) => (
                                        <SelectItem key={valor} value={valor}>
                                            {etiqueta}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        }
                    />
                </TabsContent>
            </Tabs>

            {persona ? (
                <HistorialDialog
                    eventoId={eventoId}
                    persona={persona}
                    onClose={() => setPersona(null)}
                    onRevisada={actualizar}
                />
            ) : null}
        </>
    );
}
