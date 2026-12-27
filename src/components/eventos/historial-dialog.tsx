"use client";

import { useCallback } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { eventosApi, type EventoUsuario, type Partida } from "@/lib/api/eventos";
import { PartidasTabla } from "./partidas-tabla";
import { useListaCursor } from "./use-lista-cursor";

const clavePartida = (partida: Partida) => partida.id;

type HistorialDialogProps = {
    eventoId: string;
    persona: EventoUsuario;
    onClose: () => void;
    onRevisada: () => void;
};

export function HistorialDialog({ eventoId, persona, onClose, onRevisada }: HistorialDialogProps) {
    const cargar = useCallback(
        (cursor?: string) => eventosApi.historialParticipante(eventoId, persona.uid, cursor),
        [eventoId, persona.uid],
    );
    const lista = useListaCursor(cargar, clavePartida);

    return (
        <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>Partidas de {persona.nombre || "este participante"}</DialogTitle>
                    <DialogDescription className="break-all">
                        {persona.email || "Sin correo"} · {persona.uid}
                    </DialogDescription>
                </DialogHeader>
                {/* min-w-0: la tabla se desplaza dentro del diálogo en pantallas pequeñas. */}
                <div className="min-w-0">
                    <PartidasTabla
                        id="historial-persona"
                        eventoId={eventoId}
                        lista={lista}
                        sinPersona
                        vacio="No hay partidas registradas."
                        onRevisada={() => {
                            void lista.recargar();
                            onRevisada();
                        }}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
