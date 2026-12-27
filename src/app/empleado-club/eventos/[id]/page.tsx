"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Ban, Download, Pencil, RotateCcw, Trophy } from "lucide-react";
import { ConfirmarDialog } from "@/components/eventos/confirmar-dialog";
import { EventoFormDialog } from "@/components/eventos/evento-form-dialog";
import { EventoResultados } from "@/components/eventos/evento-resultados";
import { FaseBadge } from "@/components/eventos/insignias";
import { useAccionesEvento } from "@/components/eventos/use-acciones-evento";
import { Button } from "@/components/ui/button";
import { eventosApi, type EventoDetalle } from "@/lib/api/eventos";
import { formatearFechaLeon } from "@/lib/eventos/fechas";
import {
    FASE_DESCRIPCIONES,
    formatearDuracion,
    mensajeErrorEvento,
    visibilidadLabel,
} from "@/lib/eventos/presentacion";

const tiempo = (segundos: number | null) =>
    segundos === null ? "Sin definir" : formatearDuracion(segundos * 1000);

export default function EmpleadoClubEventoPage() {
    const { id } = useParams<{ id: string }>();
    const [evento, setEvento] = useState<EventoDetalle | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [editando, setEditando] = useState(false);

    const cargar = useCallback(async () => {
        try {
            setEvento(await eventosApi.detalle(id));
            setError(null);
        } catch (causa) {
            setError(mensajeErrorEvento(causa));
        }
    }, [id]);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    const acciones = useAccionesEvento(() => void cargar());

    const volver = (
        <Link
            href="/empleado-club/eventos"
            className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-foreground"
        >
            <ArrowLeft className="h-4 w-4" /> Volver a Eventos
        </Link>
    );

    if (!evento) {
        return (
            <div className="space-y-6">
                {volver}
                {error ? (
                    <div role="alert" className="space-y-3 rounded-md border bg-card p-8 text-center">
                        <p className="text-sm text-destructive">{error}</p>
                        <Button variant="outline" onClick={() => void cargar()}>
                            Reintentar
                        </Button>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">Cargando evento...</p>
                )}
            </div>
        );
    }

    const { reglas, audiencia } = evento;
    const datos: Array<[string, string]> = [
        ["Videojuego", evento.juego.nombre],
        ["Inicio", formatearFechaLeon(evento.fechaInicio)],
        ["Finalización", formatearFechaLeon(evento.fechaFin)],
        [
            "Visibilidad",
            visibilidadLabel({
                audiencia: {
                    visibilidad: audiencia.visibilidad,
                    usuariosPermitidosCount: audiencia.usuariosPermitidos.length,
                },
            }),
        ],
        ["Periodo de gracia", tiempo(reglas.graciaEntregaSegundos)],
    ];

    return (
        <div className="space-y-6">
            {volver}
            {error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : null}

            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                    {evento.imagenUrl ? (
                        <Image
                            src={evento.imagenUrl}
                            alt={`Portada de ${evento.nombre}`}
                            width={256}
                            height={160}
                            className="h-20 w-32 shrink-0 rounded-md object-cover"
                        />
                    ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Trophy className="h-6 w-6" />
                        </div>
                    )}
                    <div className="min-w-0 space-y-2">
                        <h1 className="break-words font-headline text-3xl font-bold">{evento.nombre}</h1>
                        <div className="flex flex-wrap items-center gap-2">
                            <FaseBadge fase={evento.fase} />
                            <span className="text-sm text-muted-foreground">
                                {FASE_DESCRIPCIONES[evento.fase]}
                            </span>
                        </div>
                        <p className="whitespace-pre-line break-words text-sm text-text-secondary">
                            {evento.descripcion}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <Button
                        onClick={() => void acciones.exportar(evento)}
                        disabled={acciones.exportando !== null}
                    >
                        <Download className="mr-2 h-4 w-4" />
                        {acciones.exportando ? "Exportando..." : "Exportar CSV"}
                    </Button>
                    <Button variant="outline" onClick={() => setEditando(true)}>
                        <Pencil className="mr-2 h-4 w-4" /> Editar
                    </Button>
                    <Button variant="outline" onClick={() => acciones.pedirCambioDeEstatus(evento)}>
                        {evento.estatus ? (
                            <Ban className="mr-2 h-4 w-4" />
                        ) : (
                            <RotateCcw className="mr-2 h-4 w-4" />
                        )}
                        {evento.estatus ? "Desactivar" : "Activar"}
                    </Button>
                </div>
            </div>

            <dl className="grid grid-cols-2 gap-4 rounded-md border bg-card p-4 text-sm md:grid-cols-4">
                {datos.map(([titulo, valor]) => (
                    <div key={titulo}>
                        <dt className="text-xs text-muted-foreground">{titulo}</dt>
                        <dd className="font-medium">{valor}</dd>
                    </div>
                ))}
            </dl>

            {audiencia.visibilidad === "restringido" ? (
                <details className="rounded-md border bg-card p-4 text-sm">
                    <summary className="cursor-pointer font-medium">
                        Usuarios autorizados ({audiencia.usuarios.length})
                    </summary>
                    <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                        {audiencia.usuarios.map((usuario) => (
                            <li key={usuario.uid} className="rounded-md bg-muted px-3 py-2">
                                <span className="block font-medium">{usuario.nombre || "Sin nombre"}</span>
                                <span className="block break-all text-xs text-muted-foreground">
                                    {usuario.email || "Sin correo"} · {usuario.uid}
                                </span>
                            </li>
                        ))}
                    </ul>
                </details>
            ) : null}

            <EventoResultados eventoId={evento.id} />

            <EventoFormDialog
                open={editando}
                eventoId={evento.id}
                onClose={() => setEditando(false)}
                onSaved={() => void cargar()}
            />
            <ConfirmarDialog {...acciones.confirmacion} />
        </div>
    );
}
