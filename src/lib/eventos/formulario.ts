import type {
    EventoDetalle,
    EventoUsuario,
    EventoVisibilidad,
    GuardarEventoDTO,
} from "@/lib/api/eventos";
import { isoALocalLeon, localLeonAIso } from "./fechas";

export const NOMBRE_MAX = 100;
export const DESCRIPCION_MAX = 1000;
export const USUARIOS_MAX = 500;
const UN_DIA_SEGUNDOS = 86_400;

export const UNIDADES_TIEMPO = { segundos: 1, minutos: 60, horas: 3600 } as const;
export type UnidadTiempo = keyof typeof UNIDADES_TIEMPO;
export type TiempoCampo = { valor: string; unidad: UnidadTiempo };

export type EventoForm = {
    nombre: string;
    descripcion: string;
    juegoId: string;
    /** Valores de datetime-local, en hora de León. */
    fechaInicio: string;
    fechaFin: string;
    visibilidad: EventoVisibilidad;
    usuarios: EventoUsuario[];
    gracia: TiempoCampo;
    estatus: boolean;
};

export type CampoEvento =
    | "nombre"
    | "descripcion"
    | "juegoId"
    | "fechaInicio"
    | "fechaFin"
    | "usuarios"
    | "gracia";
export type ErroresEvento = Partial<Record<CampoEvento, string>>;

/** Sin gracia propuesta: se decide en cada evento. */
export const EVENTO_FORM_VACIO: EventoForm = {
    nombre: "",
    descripcion: "",
    juegoId: "",
    fechaInicio: "",
    fechaFin: "",
    visibilidad: "publico",
    usuarios: [],
    gracia: { valor: "", unidad: "minutos" },
    estatus: false,
};

function aCampo(segundos: number | null): TiempoCampo {
    if (segundos === null) return EVENTO_FORM_VACIO.gracia;
    const unidad: UnidadTiempo =
        segundos > 0 && segundos % 3600 === 0
            ? "horas"
            : segundos > 0 && segundos % 60 === 0
              ? "minutos"
              : "segundos";
    return { valor: String(segundos / UNIDADES_TIEMPO[unidad]), unidad };
}

function aSegundos({ valor, unidad }: TiempoCampo): number | null {
    const limpio = valor.trim();
    return /^\d+$/.test(limpio) ? Number(limpio) * UNIDADES_TIEMPO[unidad] : null;
}

export function formDesdeEvento(evento: EventoDetalle): EventoForm {
    return {
        nombre: evento.nombre,
        descripcion: evento.descripcion,
        juegoId: evento.juego.id,
        fechaInicio: isoALocalLeon(evento.fechaInicio),
        fechaFin: isoALocalLeon(evento.fechaFin),
        visibilidad: evento.audiencia.visibilidad,
        usuarios: evento.audiencia.usuarios,
        gracia: aCampo(evento.reglas.graciaEntregaSegundos),
        estatus: evento.estatus,
    };
}

/**
 * El campo solo muestra minutos. Si no se tocó, se conserva el instante exacto
 * guardado: el backend compara la fecha de inicio cuando ya hay partidas.
 */
function resolverFecha(valor: string, original?: string): string | null {
    return original && valor === isoALocalLeon(original) ? original : localLeonAIso(valor);
}

/** Las mismas reglas que aplica el backend, para avisar antes de enviar. */
export function validarEvento(
    form: EventoForm,
    original: EventoDetalle | null,
    ahora = new Date(),
): ErroresEvento {
    const errores: ErroresEvento = {};
    const nombre = form.nombre.trim();
    const descripcion = form.descripcion.trim();

    if (!nombre) errores.nombre = "Escribe el nombre del evento.";
    else if (nombre.length > NOMBRE_MAX) errores.nombre = `Usa como máximo ${NOMBRE_MAX} caracteres.`;

    if (!descripcion) errores.descripcion = "Escribe la descripción del evento.";
    else if (descripcion.length > DESCRIPCION_MAX) {
        errores.descripcion = `Usa como máximo ${DESCRIPCION_MAX} caracteres.`;
    }

    if (!form.juegoId) errores.juegoId = "Selecciona el videojuego.";

    const inicio = resolverFecha(form.fechaInicio, original?.fechaInicio);
    const fin = resolverFecha(form.fechaFin, original?.fechaFin);
    if (!inicio) errores.fechaInicio = "Indica la fecha y hora de inicio.";
    if (!fin) errores.fechaFin = "Indica la fecha y hora de finalización.";
    if (inicio && fin) {
        // Un evento activo que ya terminó se puede seguir corrigiendo.
        const abre = form.estatus && !original?.estatus;
        if (Date.parse(fin) <= Date.parse(inicio)) {
            errores.fechaFin = "La finalización debe ser posterior al inicio.";
        } else if (Date.parse(fin) <= ahora.getTime() && (!original || abre)) {
            errores.fechaFin = original
                ? "No se puede activar un evento que ya terminó."
                : "La finalización ya pasó.";
        }
    }

    if (form.visibilidad === "restringido" && form.usuarios.length === 0) {
        errores.usuarios = "Selecciona al menos un usuario autorizado.";
    } else if (form.usuarios.length > USUARIOS_MAX) {
        errores.usuarios = `Puedes autorizar como máximo a ${USUARIOS_MAX} usuarios.`;
    }

    const gracia = aSegundos(form.gracia);
    if (form.gracia.valor.trim() || form.estatus) {
        if (gracia === null) {
            errores.gracia = form.gracia.valor.trim()
                ? "Escribe un número entero."
                : "Es obligatorio para activar el evento. Puede ser 0.";
        } else if (gracia > UN_DIA_SEGUNDOS) {
            errores.gracia = "Puede ser como máximo de 24 horas.";
        }
    }

    return errores;
}

/** Llamar solo después de validarEvento sin errores. */
export function construirPayload(
    form: EventoForm,
    original: EventoDetalle | null,
): GuardarEventoDTO {
    return {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        juegoId: form.juegoId,
        fechaInicio: resolverFecha(form.fechaInicio, original?.fechaInicio) ?? "",
        fechaFin: resolverFecha(form.fechaFin, original?.fechaFin) ?? "",
        estatus: form.estatus,
        audiencia: {
            visibilidad: form.visibilidad,
            // Como en Rewards: la lista se conserva aunque el evento pase a ser público.
            usuariosPermitidos: form.usuarios.map((usuario) => usuario.uid),
        },
        reglas: { graciaEntregaSegundos: aSegundos(form.gracia) },
    };
}
