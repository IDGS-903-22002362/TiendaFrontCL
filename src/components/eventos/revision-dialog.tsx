"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { eventosApi, type Partida, type RevisionDecision } from "@/lib/api/eventos";
import { formatearFechaLeon } from "@/lib/eventos/fechas";
import {
    VALIDACION_LABELS,
    formatearDuracion,
    formatearNumero,
    mensajeErrorEvento,
    motivoLabel,
    sePuedeRevisar,
} from "@/lib/eventos/presentacion";
import { ConfirmarDialog } from "./confirmar-dialog";
import { PartidaBadge } from "./insignias";

const MOTIVO_MIN = 3;
const MOTIVO_MAX = 300;

type RevisionDialogProps = {
    eventoId: string;
    /** null cierra el diálogo. */
    partida: Partida | null;
    onClose: () => void;
    onRevisada: () => void;
};

/** Detalle de una partida, con aprobación o rechazo si admite revisión. */
export function RevisionDialog({ eventoId, partida, onClose, onRevisada }: RevisionDialogProps) {
    const { toast } = useToast();
    const [motivo, setMotivo] = useState("");
    const [decision, setDecision] = useState<RevisionDecision | null>(null);
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        setMotivo("");
        setDecision(null);
    }, [partida]);

    if (!partida) return null;

    const estado = partida.validacion?.estado;
    const motivoValido = motivo.trim().length >= MOTIVO_MIN;
    const persona = partida.nombre || partida.email || partida.uid;

    const revisar = async () => {
        if (!decision) return;
        setGuardando(true);
        try {
            await eventosApi.revisarPartida(eventoId, partida.id, decision, motivo.trim());
            toast({
                title: decision === "aprobar" ? "Partida aprobada" : "Partida rechazada",
                description: `Se actualizó el ranking de ${persona}.`,
            });
            onRevisada();
            onClose();
        } catch (error) {
            setDecision(null);
            toast({
                variant: "destructive",
                title: "No se guardó la revisión",
                description: mensajeErrorEvento(error),
            });
        } finally {
            setGuardando(false);
        }
    };

    const datos: Array<[string, string]> = [
        ["Puntuación", formatearNumero(partida.puntuacion)],
        ["Nivel", formatearNumero(partida.nivel)],
        ["Inicio", formatearFechaLeon(partida.iniciadaEn, true)],
        ["Entrega", formatearFechaLeon(partida.finalizadaEn, true)],
        ["Duración medida", formatearDuracion(partida.duracionServidorMs)],
        ["Duración en el teléfono", formatearDuracion(partida.duracionClienteMs)],
        ["Versión del juego", partida.versionJuego],
    ];

    return (
        <Dialog open onOpenChange={(abierto) => !abierto && !guardando && onClose()}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Detalle de la partida</DialogTitle>
                    <DialogDescription className="break-all">
                        {persona} · {partida.email || "Sin correo"} · {partida.uid}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-5">
                    <PartidaBadge partida={partida} />

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border p-4 text-sm sm:grid-cols-3">
                        {datos.map(([titulo, valor]) => (
                            <div key={titulo}>
                                <dt className="text-xs text-muted-foreground">{titulo}</dt>
                                <dd className="font-medium">{valor}</dd>
                            </div>
                        ))}
                    </dl>

                    {partida.validacion?.motivos.length ? (
                        <div className="space-y-2">
                            <p className="text-sm font-medium">Por qué se marcó</p>
                            <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                                {partida.validacion.motivos.map((codigo) => (
                                    <li key={codigo}>{motivoLabel(codigo)}</li>
                                ))}
                            </ul>
                        </div>
                    ) : null}

                    {partida.progreso.length > 0 ? (
                        <div className="space-y-2">
                            <p className="text-sm font-medium">Avance registrado</p>
                            <ul className="max-h-40 divide-y overflow-y-auto rounded-md border text-sm">
                                {partida.progreso.map((paso, indice) => (
                                    <li key={indice} className="flex justify-between gap-3 px-3 py-2">
                                        <span>Nivel {paso.nivel}</span>
                                        <span>{formatearNumero(paso.puntuacion)} puntos</span>
                                        <span className="text-muted-foreground">
                                            {formatearFechaLeon(paso.registradoEn, true)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}

                    {partida.revision ? (
                        <div className="rounded-md bg-muted p-3 text-sm">
                            <p className="font-medium">
                                {partida.revision.decision === "aprobar" ? "Aprobada" : "Rechazada"} el{" "}
                                {formatearFechaLeon(partida.revision.en)}
                            </p>
                            <p className="text-text-secondary">
                                Antes: {VALIDACION_LABELS[partida.revision.estadoAnterior]}. Motivo:{" "}
                                {partida.revision.motivo}
                            </p>
                        </div>
                    ) : null}

                    {sePuedeRevisar(partida) ? (
                        <div className="space-y-3 border-t pt-4">
                            <div className="space-y-2">
                                <Label htmlFor="revisionMotivo">Motivo de la decisión *</Label>
                                <Textarea
                                    id="revisionMotivo"
                                    rows={3}
                                    maxLength={MOTIVO_MAX}
                                    value={motivo}
                                    onChange={(event) => setMotivo(event.target.value)}
                                    disabled={guardando}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Escribe al menos {MOTIVO_MIN} caracteres. Queda guardado con tu usuario y la fecha.
                                </p>
                            </div>
                            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                {estado !== "rechazada" ? (
                                    <Button
                                        variant="outline"
                                        className="text-destructive hover:text-destructive"
                                        disabled={!motivoValido || guardando}
                                        onClick={() => setDecision("anular")}
                                    >
                                        Rechazar
                                    </Button>
                                ) : null}
                                {estado !== "valida" ? (
                                    <Button
                                        disabled={!motivoValido || guardando}
                                        onClick={() => setDecision("aprobar")}
                                    >
                                        Aprobar
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                    ) : null}
                </div>

                <ConfirmarDialog
                    open={decision !== null}
                    titulo={decision === "aprobar" ? "¿Aprobar esta partida?" : "¿Rechazar esta partida?"}
                    descripcion={
                        decision === "aprobar"
                            ? `Los ${formatearNumero(partida.puntuacion)} puntos de ${persona} contarán en el ranking oficial.`
                            : `Los ${formatearNumero(partida.puntuacion)} puntos de ${persona} no contarán en el ranking oficial.`
                    }
                    accion={decision === "aprobar" ? "Aprobar partida" : "Rechazar partida"}
                    destructiva={decision === "anular"}
                    ocupado={guardando}
                    onConfirm={() => void revisar()}
                    onClose={() => setDecision(null)}
                />
            </DialogContent>
        </Dialog>
    );
}
