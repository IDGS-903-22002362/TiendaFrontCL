import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@/lib/api/client";
import type { EventoDetalle } from "@/lib/api/eventos";
import { formatearFechaLeon, isoALocalLeon, localLeonAIso } from "./fechas";
import {
    EVENTO_FORM_VACIO,
    construirPayload,
    formDesdeEvento,
    validarEvento,
    type EventoForm,
} from "./formulario";
import {
    formatearDuracion,
    mensajeErrorEvento,
    motivoLabel,
    normalizarBusqueda,
    partidaEstadoLabel,
    sePuedeRevisar,
} from "./presentacion";
import { esExportacion, eventosBackendPath } from "./proxy-path";

const AHORA = new Date("2026-12-23T18:00:00.000Z");
const usuario = { uid: "u1", nombre: "José Núñez", email: "jose@ejemplo.test" };

const valido: EventoForm = {
    ...EVENTO_FORM_VACIO,
    nombre: " Copa Garritas ",
    descripcion: "Gana quien logre más puntos.",
    juegoId: "garritas",
    fechaInicio: "2026-12-24T10:00",
    fechaFin: "2026-12-31T20:30",
};

const guardado: EventoDetalle = {
    id: "e1",
    nombre: "Copa",
    descripcion: "x",
    imagenUrl: null,
    juego: { id: "garritas", nombre: "Garritas" },
    fechaInicio: "2026-12-20T16:00:37.500Z",
    fechaFin: "2026-12-31T06:00:00.000Z",
    fase: "en_curso",
    estatus: true,
    tienePartidas: true,
    reglas: { graciaEntregaSegundos: 90 },
    audiencia: { visibilidad: "restringido", usuariosPermitidos: ["u1"], usuarios: [usuario] },
    createdAt: "2026-12-19T00:00:00.000Z",
    updatedAt: "2026-12-19T00:00:00.000Z",
};

describe("fechas en hora de León", () => {
    it("lee lo capturado como hora de León y no de la computadora", () => {
        assert.equal(localLeonAIso("2026-12-24T10:00"), "2026-12-24T16:00:00.000Z");
        // México ya no usa horario de verano: en julio sigue siendo UTC-6.
        assert.equal(localLeonAIso("2027-07-01T10:00"), "2027-07-01T16:00:00.000Z");
        assert.equal(localLeonAIso("2026-12-31T23:59"), "2027-01-01T05:59:00.000Z");
        assert.equal(localLeonAIso("2026-12-31T00:00"), "2026-12-31T06:00:00.000Z");
    });

    it("muestra la misma fecha que se guardó", () => {
        for (const local of ["2026-12-24T00:00", "2027-02-28T23:59", "2028-02-29T12:05"]) {
            assert.equal(isoALocalLeon(localLeonAIso(local)), local);
        }
        assert.match(formatearFechaLeon("2027-01-01T05:59:00.000Z"), /31 dic 2026.*23:59/);
        assert.match(formatearFechaLeon("2026-12-24T06:00:09.000Z", true), /24 dic 2026.*00:00:09/);
    });

    it("rechaza fechas que no existen", () => {
        for (const malo of ["", "2027-02-31T10:00", "2027-13-01T10:00", "2027-01-01", "x"]) {
            assert.equal(localLeonAIso(malo), null, malo);
        }
        assert.equal(isoALocalLeon("no-es-fecha"), "");
        assert.equal(formatearFechaLeon(null), "—");
    });
});

describe("formulario de eventos", () => {
    it("acepta un borrador sin tiempos y no inventa valores", () => {
        assert.deepEqual(validarEvento(valido, null, AHORA), {});
        assert.deepEqual(construirPayload(valido, null), {
            nombre: "Copa Garritas",
            descripcion: "Gana quien logre más puntos.",
            juegoId: "garritas",
            fechaInicio: "2026-12-24T16:00:00.000Z",
            fechaFin: "2027-01-01T02:30:00.000Z",
            estatus: false,
            audiencia: { visibilidad: "publico", usuariosPermitidos: [] },
            reglas: { graciaEntregaSegundos: null },
        });
    });

    it("solo exige la gracia para activar, y admite gracia de 0", () => {
        const activo = { ...valido, estatus: true };
        assert.deepEqual(Object.keys(validarEvento(activo, null, AHORA)), ["gracia"]);

        const completo: EventoForm = {
            ...activo,
            gracia: { valor: "0", unidad: "segundos" },
        };
        assert.deepEqual(validarEvento(completo, null, AHORA), {});
        // Contrato exacto: el backend rechaza los límites retirados.
        assert.deepEqual(construirPayload(completo, null).reglas, { graciaEntregaSegundos: 0 });
        const media = { ...completo, gracia: { valor: "30", unidad: "minutos" as const } };
        assert.deepEqual(construirPayload(media, null).reglas, { graciaEntregaSegundos: 1800 });
    });

    it("no permite un evento restringido sin usuarios", () => {
        const restringido: EventoForm = { ...valido, visibilidad: "restringido" };
        assert.ok(validarEvento(restringido, null, AHORA).usuarios);
        const conUsuario = { ...restringido, usuarios: [usuario] };
        assert.deepEqual(validarEvento(conUsuario, null, AHORA), {});
        assert.deepEqual(construirPayload(conUsuario, null).audiencia, {
            visibilidad: "restringido",
            usuariosPermitidos: ["u1"],
        });
    });

    it("valida campos vacíos, orden de fechas, límites y fechas pasadas", () => {
        assert.deepEqual(Object.keys(validarEvento(EVENTO_FORM_VACIO, null, AHORA)), [
            "nombre",
            "descripcion",
            "juegoId",
            "fechaInicio",
            "fechaFin",
        ]);
        const error = (cambios: Partial<EventoForm>) =>
            Object.keys(validarEvento({ ...valido, ...cambios }, null, AHORA));
        assert.deepEqual(error({ fechaFin: valido.fechaInicio }), ["fechaFin"]);
        assert.deepEqual(
            error({ fechaInicio: "2026-12-01T10:00", fechaFin: "2026-12-02T10:00" }),
            ["fechaFin"],
        );
        assert.deepEqual(error({ gracia: { valor: "25", unidad: "horas" } }), ["gracia"]);
        assert.deepEqual(error({ gracia: { valor: "1.5", unidad: "minutos" } }), ["gracia"]);
        assert.deepEqual(error({ gracia: { valor: "-1", unidad: "segundos" } }), ["gracia"]);
        assert.deepEqual(error({ nombre: "a".repeat(101) }), ["nombre"]);
    });

    it("conserva el inicio exacto al editar un evento con partidas", () => {
        const form = formDesdeEvento(guardado);
        assert.equal(form.fechaInicio, "2026-12-20T10:00");
        assert.deepEqual(form.gracia, { valor: "90", unidad: "segundos" });

        const payload = construirPayload(form, guardado);
        assert.equal(payload.fechaInicio, guardado.fechaInicio);
        assert.deepEqual(payload.reglas, guardado.reglas);
    });

    it("permite corregir un evento activo que ya terminó, pero no activarlo de nuevo", () => {
        const despues = new Date("2027-02-01T00:00:00.000Z");
        const form = formDesdeEvento(guardado);
        assert.deepEqual(validarEvento(form, guardado, despues), {});
        assert.ok(validarEvento(form, { ...guardado, estatus: false }, despues).fechaFin);
    });
});

describe("presentación", () => {
    it("busca eventos sin importar acentos ni mayúsculas", () => {
        assert.equal(normalizarBusqueda("  Final de OTOÑO "), "final de otono");
    });

    it("traduce motivos y no oculta los desconocidos", () => {
        assert.match(motivoLabel("DEMASIADO_RAPIDA"), /duró menos/);
        assert.match(motivoLabel("NUEVO"), /NUEVO/);
    });

    it("solo se revisan partidas entregadas", () => {
        const validacion = { estado: "sospechosa" as const, motivos: [] };
        assert.equal(sePuedeRevisar({ estado: "finalizada", validacion }), true);
        assert.equal(sePuedeRevisar({ estado: "abandonada", validacion: null }), false);
        assert.equal(partidaEstadoLabel({ estado: "finalizada", validacion }), "Por revisar");
        assert.equal(partidaEstadoLabel({ estado: "expirada", validacion: null }), "Sin entregar");
    });

    it("formatea duraciones", () => {
        assert.equal(formatearDuracion(0), "0 s");
        assert.equal(formatearDuracion(61_000), "1 min 1 s");
        assert.equal(formatearDuracion(7_200_000), "2 h");
        assert.equal(formatearDuracion(null), "—");
    });

    it("explica los errores del backend", () => {
        const campos = new ApiError(400, "Validación fallida", {
            errors: [
                { campo: "reglas.graciaEntregaSegundos", mensaje: "Expected number" },
                { campo: "audiencia.usuariosPermitidos.0", mensaje: "Invalid" },
            ],
        });
        assert.equal(
            mensajeErrorEvento(campos),
            "Revisa estos campos: Periodo de gracia, Usuarios autorizados.",
        );
        assert.match(mensajeErrorEvento(new ApiError(403, "x")), /permiso/);
        assert.equal(
            mensajeErrorEvento(
                new ApiError(409, "Bloqueado", { message: "Bloqueado" }, "EVENT_LOCKED_FIELD"),
            ),
            "Bloqueado",
        );
    });
});

describe("rutas del proxy", () => {
    it("codifica cada segmento y reconoce la exportación", () => {
        assert.equal(eventosBackendPath(), "/api/eventos");
        assert.equal(eventosBackendPath(["e1", "ranking"]), "/api/eventos/e1/ranking");
        assert.equal(
            eventosBackendPath(["e1", "participantes", "a/../b", "partidas"]),
            "/api/eventos/e1/participantes/a%2F..%2Fb/partidas",
        );
        assert.equal(esExportacion(["e1", "exportar"]), true);
        assert.equal(esExportacion(["e1", "ranking"]), false);
        assert.equal(esExportacion(["exportar"]), false);
    });
});
