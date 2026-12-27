import { ApiError } from "@/lib/api/client";
import { getApiErrorMessage } from "@/lib/api/errors";
import type {
    Evento,
    EventoFase,
    Partida,
    PartidaEstado,
    ValidacionEstado,
} from "@/lib/api/eventos";

export const FASE_LABELS: Record<EventoFase, string> = {
    inactivo: "Inactivo",
    programado: "Programado",
    en_curso: "En curso",
    en_cierre: "En cierre",
    finalizado: "Finalizado",
};

export const FASE_DESCRIPCIONES: Record<EventoFase, string> = {
    inactivo: "No se muestra en la app.",
    programado: "Está activo y todavía no comienza.",
    en_curso: "Se puede jugar ahora.",
    en_cierre: "Ya terminó; aún se reciben resultados dentro del periodo de gracia.",
    finalizado: "Terminó y el ranking es definitivo, salvo revisiones pendientes.",
};

export const VALIDACION_LABELS: Record<ValidacionEstado, string> = {
    valida: "Válida",
    sospechosa: "Por revisar",
    rechazada: "Rechazada",
};

const PARTIDA_ESTADO_LABELS: Record<PartidaEstado, string> = {
    iniciada: "En juego",
    finalizada: "Finalizada",
    abandonada: "Abandonada",
    expirada: "Sin entregar",
};

/** Motivos que registra el backend al validar una partida. */
const MOTIVO_LABELS: Record<string, string> = {
    PUNTUACION_IMPOSIBLE: "La puntuación supera lo que se puede lograr en ese nivel.",
    PROGRESO_IMPOSIBLE: "El avance registrado durante la partida no es posible en el juego.",
    RESULTADO_CONTRADICE_PROGRESO: "El resultado final es menor que el avance registrado durante la partida.",
    PUNTUACION_NO_MULTIPLO_DE_10: "La puntuación no es múltiplo de 10, como exige el juego.",
    DEMASIADO_RAPIDA: "La partida duró menos de lo posible para ese resultado.",
    RELOJ_INCOHERENTE: "El teléfono informó una duración mayor que la medida por el servidor.",
    SIN_PROGRESO: "No se recibió el avance de los niveles.",
    MEJORAS_INCOHERENTES: "Las mejoras usadas no coinciden con el nivel alcanzado.",
    ACCESO_RETIRADO: "Se retiró el acceso de la persona mientras jugaba.",
};

export function motivoLabel(motivo: string): string {
    return MOTIVO_LABELS[motivo] ?? `Motivo registrado por el sistema: ${motivo}.`;
}

export function visibilidadLabel(evento: Pick<Evento, "audiencia">): string {
    if (evento.audiencia.visibilidad === "publico") return "Todos los usuarios";
    const total = evento.audiencia.usuariosPermitidosCount ?? 0;
    return `Seleccionados · ${total} ${total === 1 ? "usuario" : "usuarios"}`;
}

/** La validación cuenta más que el estado: una partida finalizada puede no ser válida. */
export function partidaEstadoLabel(partida: Pick<Partida, "estado" | "validacion">): string {
    return partida.validacion
        ? VALIDACION_LABELS[partida.validacion.estado]
        : PARTIDA_ESTADO_LABELS[partida.estado];
}

/** El backend solo revisa partidas con un resultado entregado a tiempo. */
export function sePuedeRevisar(partida: Pick<Partida, "estado" | "validacion">): boolean {
    return partida.estado === "finalizada" && partida.validacion !== null;
}

export function formatearDuracion(ms: number | null | undefined): string {
    if (ms === null || ms === undefined) return "—";
    const total = Math.round(ms / 1000);
    const horas = Math.floor(total / 3600);
    const minutos = Math.floor((total % 3600) / 60);
    const segundos = total % 60;
    return [horas && `${horas} h`, minutos && `${minutos} min`, (segundos || !total) && `${segundos} s`]
        .filter(Boolean)
        .join(" ");
}

export function formatearNumero(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? "—" : valor.toLocaleString("es-MX");
}

export function normalizarBusqueda(valor: string): string {
    return valor
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .trim();
}

const CAMPO_LABELS: Record<string, string> = {
    nombre: "Nombre",
    descripcion: "Descripción",
    juegoId: "Videojuego",
    fechaInicio: "Inicio",
    fechaFin: "Finalización",
    "audiencia.usuariosPermitidos": "Usuarios autorizados",
    "reglas.graciaEntregaSegundos": "Periodo de gracia",
    motivo: "Motivo",
};

const CODIGO_MENSAJES: Record<string, string> = {
    EVENT_NOT_FOUND: "El evento ya no existe. Actualiza la lista.",
    EVENT_INVALID_USER:
        "Uno de los usuarios autorizados ya no existe. Retíralo de la lista y vuelve a guardar.",
    EVENT_INVALID_CURSOR: "La lista cambió mientras la consultabas. Actualízala para continuar.",
};

/** Mensaje para la persona que administra; nunca muestra claves internas ni datos técnicos. */
export function mensajeErrorEvento(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.status === 401) return "Tu sesión terminó. Vuelve a iniciar sesión.";
        if (error.status === 403) return "Tu cuenta no tiene permiso para administrar eventos.";
        if (error.status === 429) {
            return "Hiciste muchas solicitudes seguidas. Espera un minuto e inténtalo de nuevo.";
        }
        const propio = error.code ? CODIGO_MENSAJES[error.code] : undefined;
        if (propio) return propio;

        const campos = error.payload?.errors;
        if (Array.isArray(campos) && campos.length > 0) {
            const nombres = campos.map(({ campo = "" }) => {
                const base = Object.keys(CAMPO_LABELS).find(
                    (clave) => campo === clave || campo.startsWith(`${clave}.`),
                );
                return base ? CAMPO_LABELS[base] : "Datos del evento";
            });
            return `Revisa estos campos: ${[...new Set(nombres)].join(", ")}.`;
        }
    }
    return getApiErrorMessage(error);
}
