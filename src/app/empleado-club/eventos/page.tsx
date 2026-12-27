"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, Download, ImageIcon, Plus, RefreshCw, RotateCcw, Trophy } from "lucide-react";
import { ConfirmarDialog } from "@/components/eventos/confirmar-dialog";
import { EventoFormDialog } from "@/components/eventos/evento-form-dialog";
import { FaseBadge } from "@/components/eventos/insignias";
import { useAccionesEvento } from "@/components/eventos/use-acciones-evento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { EVENTO_FASES, eventosApi, type Evento, type EventoFase } from "@/lib/api/eventos";
import { formatearFechaLeon } from "@/lib/eventos/fechas";
import {
    FASE_LABELS,
    formatearNumero,
    mensajeErrorEvento,
    normalizarBusqueda,
    visibilidadLabel,
} from "@/lib/eventos/presentacion";

const POR_PAGINA = 10;
const COLUMNAS = 9;

export default function EmpleadoClubEventosPage() {
    const [eventos, setEventos] = useState<Evento[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busqueda, setBusqueda] = useState("");
    const [fase, setFase] = useState<EventoFase | "todos">("todos");
    const [pagina, setPagina] = useState(1);
    /** undefined: cerrado; null: evento nuevo. */
    const [enEdicion, setEnEdicion] = useState<string | null | undefined>(undefined);

    const cargar = useCallback(async () => {
        setCargando(true);
        try {
            setEventos(await eventosApi.listar());
            setError(null);
        } catch (causa) {
            setError(mensajeErrorEvento(causa));
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    useEffect(() => setPagina(1), [busqueda, fase]);

    const acciones = useAccionesEvento(() => void cargar());

    const filtrados = useMemo(() => {
        const termino = normalizarBusqueda(busqueda);
        return eventos.filter(
            (evento) =>
                (fase === "todos" || evento.fase === fase) &&
                normalizarBusqueda(evento.nombre).includes(termino),
        );
    }, [busqueda, eventos, fase]);
    const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
    const actual = Math.min(pagina, paginas);
    const inicio = (actual - 1) * POR_PAGINA;
    const visibles = useMemo(
        () => filtrados.slice(inicio, inicio + POR_PAGINA),
        [filtrados, inicio],
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Trophy className="h-6 w-6" />
                    </div>
                    <div>
                        <h1 className="font-headline text-3xl font-bold">Gestión de Eventos</h1>
                        <p className="text-sm text-muted-foreground">
                            Administra competencias de videojuegos, su ranking y sus partidas.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => void cargar()}
                        disabled={cargando}
                        aria-label="Actualizar eventos"
                    >
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button onClick={() => setEnEdicion(null)}>
                        <Plus className="mr-2 h-4 w-4" /> Crear evento
                    </Button>
                </div>
            </div>

            <div className="rounded-md border bg-card p-4">
                <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]">
                    <div className="space-y-1">
                        <Label htmlFor="eventosBusqueda" className="text-xs">
                            Búsqueda de eventos
                        </Label>
                        <Input
                            id="eventosBusqueda"
                            placeholder="Buscar por nombre"
                            value={busqueda}
                            onChange={(event) => setBusqueda(event.target.value)}
                        />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="eventosFase" className="text-xs">
                            Estado
                        </Label>
                        <Select
                            value={fase}
                            onValueChange={(valor) => setFase(valor as EventoFase | "todos")}
                        >
                            <SelectTrigger id="eventosFase" className="w-full sm:w-[170px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="todos">Todos</SelectItem>
                                {EVENTO_FASES.map((valor) => (
                                    <SelectItem key={valor} value={valor}>
                                        {FASE_LABELS[valor]}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <Button
                        variant="ghost"
                        onClick={() => {
                            setBusqueda("");
                            setFase("todos");
                        }}
                        disabled={!busqueda && fase === "todos"}
                    >
                        Limpiar filtros
                    </Button>
                </div>
            </div>

            <div className="rounded-md border bg-card">
                {error && eventos.length > 0 ? (
                    <p role="alert" className="border-b p-4 text-sm text-destructive">
                        {error}
                    </p>
                ) : null}
                {/* Compacta y con las acciones fijas, para usarlas sin desplazar la tabla en una laptop. */}
                <Table className="[&_td]:px-2 [&_th]:px-2 [&_th]:tracking-wide">
                    <TableHeader>
                        <TableRow>
                            <TableHead>Portada</TableHead>
                            <TableHead>Nombre</TableHead>
                            <TableHead>Videojuego</TableHead>
                            <TableHead>Inicio</TableHead>
                            <TableHead>Finalización</TableHead>
                            <TableHead>Visibilidad</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead className="text-right">Participantes</TableHead>
                            <TableHead className="bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))] text-right lg:sticky lg:right-0">
                                Acciones
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibles.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={COLUMNAS}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    {error ? (
                                        <div role="alert" className="space-y-3">
                                            <p className="text-destructive">{error}</p>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => void cargar()}
                                                disabled={cargando}
                                            >
                                                Reintentar
                                            </Button>
                                        </div>
                                    ) : cargando ? (
                                        "Cargando eventos..."
                                    ) : eventos.length === 0 ? (
                                        "Todavía no hay eventos. Usa “Crear evento” para agregar el primero."
                                    ) : (
                                        "No hay eventos que coincidan con los filtros."
                                    )}
                                </TableCell>
                            </TableRow>
                        ) : (
                            visibles.map((evento) => (
                                <TableRow key={evento.id}>
                                    <TableCell>
                                        {evento.imagenUrl ? (
                                            <Image
                                                src={evento.imagenUrl}
                                                alt={`Portada de ${evento.nombre}`}
                                                width={64}
                                                height={48}
                                                className="h-12 w-16 max-w-none rounded-md object-cover"
                                            />
                                        ) : (
                                            <div
                                                className="flex h-12 w-16 items-center justify-center rounded-md bg-muted text-muted-foreground"
                                                title="Sin portada"
                                            >
                                                <ImageIcon className="h-5 w-5" />
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="min-w-[140px] font-medium text-foreground">
                                        <Link
                                            href={`/empleado-club/eventos/${evento.id}`}
                                            className="hover:text-primary hover:underline"
                                        >
                                            {evento.nombre}
                                        </Link>
                                    </TableCell>
                                    <TableCell>{evento.juego.nombre}</TableCell>
                                    <TableCell className="min-w-[104px]">
                                        {formatearFechaLeon(evento.fechaInicio)}
                                    </TableCell>
                                    <TableCell className="min-w-[104px]">
                                        {formatearFechaLeon(evento.fechaFin)}
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={
                                                evento.audiencia.visibilidad === "publico"
                                                    ? "secondary"
                                                    : "outline"
                                            }
                                        >
                                            {visibilidadLabel(evento)}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <FaseBadge fase={evento.fase} />
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {formatearNumero(evento.participantesCount)}
                                    </TableCell>
                                    <TableCell className="bg-card text-right lg:sticky lg:right-0">
                                        <div className="ml-auto flex w-[152px] flex-wrap items-center justify-end gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-8 px-2"
                                                onClick={() => setEnEdicion(evento.id)}
                                            >
                                                Editar
                                            </Button>
                                            <Button asChild variant="outline" size="sm" className="h-8 px-2">
                                                <Link href={`/empleado-club/eventos/${evento.id}`}>
                                                    Resultados
                                                </Link>
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8"
                                                onClick={() => void acciones.exportar(evento)}
                                                disabled={acciones.exportando !== null}
                                                title="Exportar ranking"
                                                aria-label={`Exportar el ranking de ${evento.nombre}`}
                                            >
                                                <Download className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                variant={evento.estatus ? "ghost" : "outline"}
                                                size="icon"
                                                className={
                                                    evento.estatus
                                                        ? "h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                        : "h-8 w-8 border-green-200 text-green-600 hover:bg-green-50 hover:text-green-700"
                                                }
                                                onClick={() => acciones.pedirCambioDeEstatus(evento)}
                                                title={evento.estatus ? "Desactivar evento" : "Activar evento"}
                                                aria-label={`${evento.estatus ? "Desactivar" : "Activar"} ${evento.nombre}`}
                                            >
                                                {evento.estatus ? (
                                                    <Ban className="h-4 w-4" />
                                                ) : (
                                                    <RotateCcw className="h-4 w-4" />
                                                )}
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>

                {filtrados.length > 0 ? (
                    <div className="flex flex-col items-center justify-between gap-4 border-t p-4 sm:flex-row">
                        <p className="text-sm text-muted-foreground">
                            Mostrando {inicio + 1} - {inicio + visibles.length} de {filtrados.length}{" "}
                            {filtrados.length === 1 ? "evento" : "eventos"} · Hora de León, Gto.
                        </p>
                        {paginas > 1 ? (
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPagina(actual - 1)}
                                    disabled={actual === 1}
                                >
                                    Anterior
                                </Button>
                                <span className="text-sm text-muted-foreground">
                                    Página {actual} de {paginas}
                                </span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPagina(actual + 1)}
                                    disabled={actual === paginas}
                                >
                                    Siguiente
                                </Button>
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </div>

            <EventoFormDialog
                open={enEdicion !== undefined}
                eventoId={enEdicion ?? null}
                onClose={() => setEnEdicion(undefined)}
                onSaved={() => void cargar()}
            />
            <ConfirmarDialog {...acciones.confirmacion} />
        </div>
    );
}
