import { ApiError, apiFetch, prepareApiRequest } from "./client";

export const EVENTO_FASES = [
    "inactivo",
    "programado",
    "en_curso",
    "en_cierre",
    "finalizado",
] as const;
export type EventoFase = (typeof EVENTO_FASES)[number];

export type EventoVisibilidad = "publico" | "restringido";
export type ValidacionEstado = "valida" | "sospechosa" | "rechazada";
export type PartidaEstado = "iniciada" | "finalizada" | "abandonada" | "expirada";
export type RevisionDecision = "aprobar" | "anular";

export type EventoJuego = { id: string; nombre: string };

/** Las partidas no tienen límite de cantidad ni de duración. */
export type EventoReglas = {
    graciaEntregaSegundos: number | null;
};

export type EventoUsuario = { uid: string; nombre: string; email: string };

export type Evento = {
    id: string;
    nombre: string;
    descripcion: string;
    imagenUrl: string | null;
    juego: EventoJuego;
    fechaInicio: string;
    fechaFin: string;
    fase: EventoFase;
    reglas: EventoReglas;
    estatus: boolean;
    tienePartidas: boolean;
    audiencia: { visibilidad: EventoVisibilidad; usuariosPermitidosCount?: number };
    /** Personas que iniciaron al menos una partida. Solo viene en la lista. */
    participantesCount: number;
    createdAt: string;
    updatedAt: string;
};

export type EventoDetalle = Omit<Evento, "audiencia" | "participantesCount"> & {
    audiencia: {
        visibilidad: EventoVisibilidad;
        usuariosPermitidos: string[];
        usuarios: EventoUsuario[];
    };
};

export type GuardarEventoDTO = {
    nombre: string;
    descripcion: string;
    juegoId: string;
    fechaInicio: string;
    fechaFin: string;
    estatus: boolean;
    audiencia: { visibilidad: EventoVisibilidad; usuariosPermitidos: string[] };
    reglas: EventoReglas;
};

export type RankingFila = EventoUsuario & {
    posicion: number;
    empate: boolean;
    mejorPuntuacion: number | null;
    mejorNivel: number | null;
    mejorPartidaId: string | null;
    partidasTotales: number;
    partidasValidas: number;
    recordEn: string | null;
};

export type Participante = EventoUsuario & {
    partidasTotales: number;
    partidasValidas: number;
    mejorPuntuacion: number | null;
    mejorNivel: number | null;
    recordEn: string | null;
    enRanking: boolean;
    excluido: boolean;
    motivoExclusion: string | null;
    primeraPartidaEn: string;
    ultimaPartidaEn: string;
};

export type Partida = EventoUsuario & {
    id: string;
    juegoId: string;
    versionJuego: string;
    estado: PartidaEstado;
    puntuacion: number | null;
    nivel: number | null;
    iniciadaEn: string | null;
    entregaLimite: string | null;
    finalizadaEn: string | null;
    duracionServidorMs: number | null;
    duracionClienteMs: number | null;
    progreso: Array<{ nivel: number; puntuacion: number; registradoEn: string | null }>;
    resumen: Record<string, unknown> | null;
    validacion: { estado: ValidacionEstado; motivos: string[] } | null;
    revision: {
        decision: RevisionDecision;
        motivo: string;
        por: string;
        en: string;
        estadoAnterior: ValidacionEstado;
    } | null;
};

export type Pagina<T> = { cursor: string | null; data: T[] };

type Respuesta<T> = { success: true; message?: string; data: T };
type RespuestaPagina<T> = { success: true } & Pagina<T>;

/** El máximo que acepta el backend por consulta. */
export const EVENTOS_LIMITE_PAGINA = 100;

export const PORTADA_TIPOS = ["image/jpeg", "image/png", "image/webp"] as const;
export const PORTADA_ACCEPT = PORTADA_TIPOS.join(",");
export const PORTADA_MAX_BYTES = 10 * 1024 * 1024;

const LOCAL = { local: true } as const;
const ruta = (...segmentos: string[]) =>
    ["/api/eventos", ...segmentos.map((segmento) => encodeURIComponent(segmento))].join("/");

function conConsulta(base: string, valores: Record<string, string | undefined>) {
    const params = new URLSearchParams({ limite: String(EVENTOS_LIMITE_PAGINA) });
    Object.entries(valores).forEach(([clave, valor]) => {
        if (valor) params.set(clave, valor);
    });
    return `${base}?${params.toString()}`;
}

async function pagina<T>(base: string, valores: Record<string, string | undefined>) {
    const { cursor, data } = await apiFetch<RespuestaPagina<T>>(
        conConsulta(base, valores),
        { method: "GET" },
        LOCAL,
    );
    return { cursor: cursor ?? null, data: data ?? [] } satisfies Pagina<T>;
}

async function enviar<T>(url: string, method: "POST" | "PUT" | "DELETE", body?: BodyInit) {
    const { data } = await apiFetch<Respuesta<T>>(url, { method, body }, LOCAL);
    return data;
}

function nombreDeArchivo(cabecera: string | null): string {
    return /filename="([^"]+)"/.exec(cabecera ?? "")?.[1] ?? "ranking-evento.csv";
}

export const eventosApi = {
    async juegos() {
        const { data } = await apiFetch<Respuesta<EventoJuego[]>>(
            ruta("juegos"),
            { method: "GET" },
            LOCAL,
        );
        return data ?? [];
    },

    async listar() {
        const { data } = await apiFetch<Respuesta<Evento[]>>(ruta(), { method: "GET" }, LOCAL);
        return data ?? [];
    },

    async detalle(id: string) {
        const { data } = await apiFetch<Respuesta<EventoDetalle>>(
            ruta(id),
            { method: "GET" },
            LOCAL,
        );
        return data;
    },

    crear: (payload: GuardarEventoDTO) =>
        enviar<EventoDetalle>(ruta(), "POST", JSON.stringify(payload)),

    editar: (id: string, payload: GuardarEventoDTO) =>
        enviar<EventoDetalle>(ruta(id), "PUT", JSON.stringify(payload)),

    cambiarEstatus: (id: string, estatus: boolean) =>
        enviar<EventoDetalle>(ruta(id, "estatus"), "PUT", JSON.stringify({ estatus })),

    subirPortada(id: string, archivo: File) {
        const formData = new FormData();
        formData.append("imagen", archivo);
        return enviar<EventoDetalle>(ruta(id, "imagen"), "POST", formData);
    },

    quitarPortada: (id: string) => enviar<EventoDetalle>(ruta(id, "imagen"), "DELETE"),

    /** `q` busca por nombre, correo o UID en todo el evento. */
    ranking: (id: string, q?: string, cursor?: string) =>
        pagina<RankingFila>(ruta(id, "ranking"), { q, cursor }),

    participantes: (id: string, q?: string, cursor?: string) =>
        pagina<Participante>(ruta(id, "participantes"), { q, cursor }),

    historialParticipante: (id: string, uid: string, cursor?: string) =>
        pagina<Partida>(ruta(id, "participantes", uid, "partidas"), { cursor }),

    partidas: (id: string, validacion?: ValidacionEstado, cursor?: string) =>
        pagina<Partida>(ruta(id, "partidas"), { validacion, cursor }),

    revisarPartida: (id: string, partidaId: string, decision: RevisionDecision, motivo: string) =>
        enviar<Partida>(
            ruta(id, "partidas", partidaId, "revision"),
            "PUT",
            JSON.stringify({ decision, motivo }),
        ),

    /** El archivo lo genera el backend; aquí solo se recibe. Cada descarga queda registrada allí. */
    async exportar(id: string): Promise<{ nombre: string; archivo: Blob }> {
        const { endpoint, headers } = await prepareApiRequest(ruta(id, "exportar"), {}, LOCAL);
        let response: Response;
        try {
            response = await fetch(endpoint, { headers, credentials: "include", cache: "no-store" });
        } catch {
            throw new ApiError(0, "No se pudo conectar con el servidor. Inténtalo de nuevo.");
        }

        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new ApiError(
                response.status,
                payload?.message || "No se pudo exportar el ranking.",
                payload,
                payload?.code,
            );
        }

        return {
            nombre: nombreDeArchivo(response.headers.get("content-disposition")),
            // arrayBuffer conserva la marca UTF-8 que Excel necesita para los acentos.
            archivo: new Blob([await response.arrayBuffer()], { type: "text/csv;charset=utf-8" }),
        };
    },
};
