"use client";

import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { eventosApi, type Evento, type EventoDetalle } from "@/lib/api/eventos";
import { mensajeErrorEvento } from "@/lib/eventos/presentacion";

type EventoBasico = Pick<Evento | EventoDetalle, "id" | "nombre" | "estatus">;

/** Acciones comunes a la lista y al detalle. */
export function useAccionesEvento(onCambio: () => void) {
    const { toast } = useToast();
    const [porConfirmar, setPorConfirmar] = useState<EventoBasico | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [exportando, setExportando] = useState<string | null>(null);

    const cambiarEstatus = async () => {
        if (!porConfirmar) return;
        const activar = !porConfirmar.estatus;
        setGuardando(true);
        try {
            await eventosApi.cambiarEstatus(porConfirmar.id, activar);
            toast({
                title: activar ? "Evento activado" : "Evento desactivado",
                description: `"${porConfirmar.nombre}"`,
            });
            onCambio();
        } catch (error) {
            toast({
                variant: "destructive",
                title: activar ? "No se activó el evento" : "No se desactivó el evento",
                description: mensajeErrorEvento(error),
            });
        } finally {
            setGuardando(false);
            setPorConfirmar(null);
        }
    };

    const exportar = async (evento: EventoBasico) => {
        setExportando(evento.id);
        try {
            const { nombre, archivo } = await eventosApi.exportar(evento.id);
            const url = URL.createObjectURL(archivo);
            const enlace = document.createElement("a");
            enlace.href = url;
            enlace.download = nombre;
            enlace.click();
            // La descarga empieza después del clic; liberar antes puede cancelarla.
            setTimeout(() => URL.revokeObjectURL(url), 10_000);
            toast({
                title: "Ranking exportado",
                description: `${nombre}. Contiene datos personales: guárdalo en un lugar seguro.`,
            });
        } catch (error) {
            toast({
                variant: "destructive",
                title: "No se exportó el ranking",
                description: mensajeErrorEvento(error),
            });
        } finally {
            setExportando(null);
        }
    };

    return {
        exportar,
        exportando,
        pedirCambioDeEstatus: setPorConfirmar,
        confirmacion: {
            open: porConfirmar !== null,
            titulo: porConfirmar?.estatus ? "¿Desactivar este evento?" : "¿Activar este evento?",
            descripcion: porConfirmar?.estatus
                ? `"${porConfirmar.nombre}" dejará de mostrarse en la app y nadie podrá iniciar partidas. Los resultados se conservan.`
                : `"${porConfirmar?.nombre ?? ""}" se mostrará en la app a quienes tengan acceso, según sus fechas.`,
            accion: porConfirmar?.estatus ? "Desactivar" : "Activar",
            destructiva: porConfirmar?.estatus,
            ocupado: guardando,
            onConfirm: () => void cambiarEstatus(),
            onClose: () => setPorConfirmar(null),
        },
    };
}
