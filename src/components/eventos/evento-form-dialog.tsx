"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ImageIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
    PORTADA_ACCEPT,
    PORTADA_MAX_BYTES,
    PORTADA_TIPOS,
    eventosApi,
    type EventoDetalle,
    type EventoJuego,
} from "@/lib/api/eventos";
import {
    DESCRIPCION_MAX,
    EVENTO_FORM_VACIO,
    NOMBRE_MAX,
    UNIDADES_TIEMPO,
    construirPayload,
    formDesdeEvento,
    validarEvento,
    type ErroresEvento,
    type EventoForm,
    type TiempoCampo,
    type UnidadTiempo,
} from "@/lib/eventos/formulario";
import { mensajeErrorEvento } from "@/lib/eventos/presentacion";
import { EventoVisibilidadFields } from "./evento-visibilidad-fields";

type Portada = { archivo: File; vista: string };

type EventoFormDialogProps = {
    open: boolean;
    /** null crea un evento nuevo. */
    eventoId: string | null;
    onClose: () => void;
    /** Se llama en cuanto algo queda guardado, aunque falte la portada. */
    onSaved: () => void;
};

export function EventoFormDialog({ open, eventoId, onClose, onSaved }: EventoFormDialogProps) {
    const { toast } = useToast();
    const [form, setForm] = useState<EventoForm>(EVENTO_FORM_VACIO);
    const [original, setOriginal] = useState<EventoDetalle | null>(null);
    const [juegos, setJuegos] = useState<EventoJuego[]>([]);
    const [errores, setErrores] = useState<ErroresEvento>({});
    const [portada, setPortadaState] = useState<Portada | null>(null);
    const [quitarPortada, setQuitarPortada] = useState(false);
    const [cargando, setCargando] = useState(false);
    const [errorCarga, setErrorCarga] = useState<string | null>(null);
    const [intento, setIntento] = useState(0);
    const [guardando, setGuardando] = useState(false);
    const vistaRef = useRef<string | null>(null);

    const setPortada = (nueva: Portada | null) => {
        if (vistaRef.current) URL.revokeObjectURL(vistaRef.current);
        vistaRef.current = nueva?.vista ?? null;
        setPortadaState(nueva);
    };

    useEffect(() => {
        if (!open) return;
        let vigente = true;
        setForm(EVENTO_FORM_VACIO);
        setOriginal(null);
        setErrores({});
        setErrorCarga(null);
        setQuitarPortada(false);
        setCargando(true);

        Promise.all([eventosApi.juegos(), eventoId ? eventosApi.detalle(eventoId) : null])
            .then(([lista, evento]) => {
                if (!vigente) return;
                setJuegos(lista);
                setOriginal(evento);
                if (evento) setForm(formDesdeEvento(evento));
            })
            .catch((error) => vigente && setErrorCarga(mensajeErrorEvento(error)))
            .finally(() => vigente && setCargando(false));

        return () => {
            vigente = false;
            if (vistaRef.current) URL.revokeObjectURL(vistaRef.current);
            vistaRef.current = null;
            setPortadaState(null);
        };
    }, [open, eventoId, intento]);

    const cambiar = (cambios: Partial<EventoForm>) => {
        setForm((actual) => ({ ...actual, ...cambios }));
        setErrores((actual) => {
            const siguientes = { ...actual };
            Object.keys(cambios).forEach((campo) => delete siguientes[campo as keyof ErroresEvento]);
            if ("estatus" in cambios) {
                delete siguientes.gracia;
                delete siguientes.fechaFin;
            }
            return siguientes;
        });
    };

    const elegirPortada = (archivo: File | undefined) => {
        if (!archivo) return;
        const problema = !PORTADA_TIPOS.includes(archivo.type as (typeof PORTADA_TIPOS)[number])
            ? "Usa una imagen JPG, PNG o WEBP."
            : archivo.size > PORTADA_MAX_BYTES
              ? "La imagen no puede exceder 10 MB."
              : null;
        if (problema) {
            toast({ variant: "destructive", title: "Portada no válida", description: problema });
            return;
        }
        setPortada({ archivo, vista: URL.createObjectURL(archivo) });
        setQuitarPortada(false);
    };

    const guardar = async () => {
        const nuevos = validarEvento(form, original);
        setErrores(nuevos);
        const [primero] = Object.values(nuevos);
        if (primero) {
            toast({ variant: "destructive", title: "Revisa el evento", description: primero });
            return;
        }

        setGuardando(true);
        let guardado: EventoDetalle;
        try {
            const payload = construirPayload(form, original);
            guardado = original
                ? await eventosApi.editar(original.id, payload)
                : await eventosApi.crear(payload);
        } catch (error) {
            toast({
                variant: "destructive",
                title: "No se guardó el evento",
                description: mensajeErrorEvento(error),
            });
            setGuardando(false);
            return;
        }

        try {
            if (portada) await eventosApi.subirPortada(guardado.id, portada.archivo);
            else if (quitarPortada) await eventosApi.quitarPortada(guardado.id);
            toast({
                title: original ? "Evento actualizado" : "Evento creado",
                description: `"${guardado.nombre}" se guardó correctamente.`,
            });
            onSaved();
            onClose();
        } catch (error) {
            // El evento ya existe: se sigue editando ese mismo para no crear otro al reintentar.
            setOriginal(guardado);
            onSaved();
            toast({
                variant: "destructive",
                title: "El evento se guardó, pero la portada no",
                description: `${mensajeErrorEvento(error)} Puedes volver a guardar para reintentarlo.`,
            });
        } finally {
            setGuardando(false);
        }
    };

    const bloqueado = cargando || guardando || errorCarga !== null;
    const conPartidas = original?.tienePartidas ?? false;
    const imagenActual = quitarPortada ? null : (original?.imagenUrl ?? null);
    const juegoFueraDeLista =
        original && !juegos.some((juego) => juego.id === original.juego.id) ? [original.juego] : [];

    return (
        <Dialog open={open} onOpenChange={(abierto) => !abierto && !guardando && onClose()}>
            <DialogContent
                className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
                onPointerDownOutside={(event) => event.preventDefault()}
                onInteractOutside={(event) => event.preventDefault()}
                onEscapeKeyDown={(event) => event.preventDefault()}
            >
                <DialogHeader>
                    <DialogTitle>{original ? "Editar evento" : "Nuevo evento"}</DialogTitle>
                    <DialogDescription>
                        Los campos con * son obligatorios. Las fechas usan la hora de León, Guanajuato.
                    </DialogDescription>
                </DialogHeader>

                {errorCarga ? (
                    <div role="alert" className="space-y-3 py-6 text-center">
                        <p className="text-sm text-destructive">{errorCarga}</p>
                        <Button variant="outline" onClick={() => setIntento((actual) => actual + 1)}>
                            Reintentar
                        </Button>
                    </div>
                ) : null}

                <form
                    className={errorCarga ? "hidden" : "space-y-5 py-2"}
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        void guardar();
                    }}
                >
                    {cargando ? (
                        <p className="text-sm text-muted-foreground">Cargando datos...</p>
                    ) : null}

                    <Campo id="eventoNombre" etiqueta="Nombre *" error={errores.nombre}>
                        <Input
                            id="eventoNombre"
                            maxLength={NOMBRE_MAX}
                            value={form.nombre}
                            onChange={(event) => cambiar({ nombre: event.target.value })}
                            aria-invalid={Boolean(errores.nombre)}
                            disabled={bloqueado}
                        />
                    </Campo>

                    <Campo id="eventoDescripcion" etiqueta="Descripción *" error={errores.descripcion}>
                        <Textarea
                            id="eventoDescripcion"
                            rows={4}
                            maxLength={DESCRIPCION_MAX}
                            value={form.descripcion}
                            onChange={(event) => cambiar({ descripcion: event.target.value })}
                            aria-invalid={Boolean(errores.descripcion)}
                            disabled={bloqueado}
                        />
                    </Campo>

                    <Campo
                        id="eventoPortada"
                        etiqueta="Imagen de portada"
                        ayuda="JPG, PNG o WEBP de hasta 10 MB. Se recomienda horizontal, 1600 × 900 px."
                    >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            {portada ? (
                                // Vista previa local, todavía sin subir.
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={portada.vista}
                                    alt="Vista previa de la nueva portada"
                                    className="h-24 w-40 rounded-md border object-cover"
                                />
                            ) : imagenActual ? (
                                <Image
                                    src={imagenActual}
                                    alt="Portada actual"
                                    width={320}
                                    height={192}
                                    className="h-24 w-40 rounded-md border object-cover"
                                />
                            ) : (
                                <div className="flex h-24 w-40 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                    <ImageIcon className="h-6 w-6" />
                                </div>
                            )}
                            <div className="flex flex-1 items-center gap-2">
                                <Input
                                    id="eventoPortada"
                                    type="file"
                                    accept={PORTADA_ACCEPT}
                                    onChange={(event) => {
                                        elegirPortada(event.target.files?.[0]);
                                        event.target.value = "";
                                    }}
                                    disabled={bloqueado}
                                />
                                {portada || imagenActual ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                        aria-label={portada ? "Descartar la nueva portada" : "Quitar la portada"}
                                        onClick={() => {
                                            if (portada) setPortada(null);
                                            else setQuitarPortada(true);
                                        }}
                                        disabled={bloqueado}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                        {quitarPortada && !portada ? (
                            <p className="text-xs text-muted-foreground">
                                La portada se quitará al guardar.
                            </p>
                        ) : null}
                    </Campo>

                    <Campo
                        id="eventoJuego"
                        etiqueta="Videojuego *"
                        error={errores.juegoId}
                        ayuda={conPartidas ? "No se puede cambiar porque ya hay partidas registradas." : undefined}
                    >
                        <Select
                            value={form.juegoId}
                            onValueChange={(juegoId) => juegoId && cambiar({ juegoId })}
                            disabled={bloqueado || conPartidas}
                        >
                            <SelectTrigger id="eventoJuego" aria-invalid={Boolean(errores.juegoId)}>
                                <SelectValue placeholder="Selecciona el videojuego" />
                            </SelectTrigger>
                            <SelectContent>
                                {[...juegos, ...juegoFueraDeLista].map((juego) => (
                                    <SelectItem key={juego.id} value={juego.id}>
                                        {juego.nombre}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Campo>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            id="eventoInicio"
                            etiqueta="Inicio *"
                            error={errores.fechaInicio}
                            ayuda={
                                conPartidas ? "No se puede cambiar porque ya hay partidas registradas." : undefined
                            }
                        >
                            <Input
                                id="eventoInicio"
                                type="datetime-local"
                                value={form.fechaInicio}
                                onChange={(event) => cambiar({ fechaInicio: event.target.value })}
                                aria-invalid={Boolean(errores.fechaInicio)}
                                disabled={bloqueado || conPartidas}
                            />
                        </Campo>
                        <Campo id="eventoFin" etiqueta="Finalización *" error={errores.fechaFin}>
                            <Input
                                id="eventoFin"
                                type="datetime-local"
                                value={form.fechaFin}
                                onChange={(event) => cambiar({ fechaFin: event.target.value })}
                                aria-invalid={Boolean(errores.fechaFin)}
                                disabled={bloqueado}
                            />
                        </Campo>
                    </div>

                    <EventoVisibilidadFields
                        // Reinicia la búsqueda al cambiar de evento.
                        key={original?.id ?? "nuevo"}
                        visibilidad={form.visibilidad}
                        usuarios={form.usuarios}
                        onVisibilidadChange={(visibilidad) => cambiar({ visibilidad })}
                        onUsuariosChange={(usuarios) => cambiar({ usuarios })}
                        error={errores.usuarios}
                        disabled={bloqueado}
                    />

                    <div className="space-y-4 rounded-md border p-4">
                        <CampoTiempo
                            id="eventoGracia"
                            etiqueta="Periodo de gracia"
                            ayuda="Después de la finalización, tiempo extra para terminar y entregar las partidas ya iniciadas. Puede ser 0. Es obligatorio para activar el evento."
                            valor={form.gracia}
                            error={errores.gracia}
                            onChange={(gracia) => cambiar({ gracia })}
                            disabled={bloqueado}
                        />
                        <p className="text-xs text-muted-foreground">
                            Mientras el evento esté en curso, cada persona puede jugar todas las partidas que quiera,
                            sin límite de duración.
                        </p>
                    </div>

                    <Campo
                        id="eventoEstatus"
                        etiqueta="Estado"
                        ayuda={
                            form.estatus
                                ? "Se mostrará en la app a quienes tengan acceso, según sus fechas."
                                : "Se guarda como borrador y no se muestra en la app."
                        }
                    >
                        <Select
                            value={form.estatus ? "activo" : "inactivo"}
                            onValueChange={(valor) => cambiar({ estatus: valor === "activo" })}
                            disabled={bloqueado}
                        >
                            <SelectTrigger id="eventoEstatus">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="inactivo">Inactivo</SelectItem>
                                <SelectItem value="activo">Activo</SelectItem>
                            </SelectContent>
                        </Select>
                    </Campo>

                    <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" onClick={onClose} disabled={guardando}>
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={bloqueado}>
                            {guardando ? "Guardando..." : original ? "Guardar cambios" : "Crear evento"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function Campo({
    id,
    etiqueta,
    error,
    ayuda,
    children,
}: {
    id: string;
    etiqueta: string;
    error?: string;
    ayuda?: string;
    children: ReactNode;
}) {
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{etiqueta}</Label>
            {children}
            {error ? (
                <p className="text-xs text-destructive">{error}</p>
            ) : ayuda ? (
                <p className="text-xs text-muted-foreground">{ayuda}</p>
            ) : null}
        </div>
    );
}

function CampoTiempo({
    id,
    etiqueta,
    ayuda,
    valor,
    error,
    onChange,
    disabled,
}: {
    id: string;
    etiqueta: string;
    ayuda: string;
    valor: TiempoCampo;
    error?: string;
    onChange: (valor: TiempoCampo) => void;
    disabled?: boolean;
}) {
    return (
        <Campo id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
            <div className="flex gap-2">
                <Input
                    id={id}
                    inputMode="numeric"
                    value={valor.valor}
                    onChange={(event) =>
                        onChange({ ...valor, valor: event.target.value.replace(/\D/g, "").slice(0, 5) })
                    }
                    aria-invalid={Boolean(error)}
                    disabled={disabled}
                />
                <Select
                    value={valor.unidad}
                    onValueChange={(unidad) => onChange({ ...valor, unidad: unidad as UnidadTiempo })}
                    disabled={disabled}
                >
                    <SelectTrigger className="w-[130px] shrink-0" aria-label={`Unidad: ${etiqueta}`}>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.keys(UNIDADES_TIEMPO).map((unidad) => (
                            <SelectItem key={unidad} value={unidad}>
                                {unidad}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </Campo>
    );
}
