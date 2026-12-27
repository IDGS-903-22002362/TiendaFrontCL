/** Zona de León, Guanajuato. El backend guarda instantes; la zona solo se usa al mostrar y capturar. */
export const ZONA_LEON = "America/Mexico_City";

const PARTES = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_LEON,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
});

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function partesEnLeon(fecha: Date) {
    const partes = Object.fromEntries(
        PARTES.formatToParts(fecha).map(({ type, value }) => [type, value]),
    );
    return {
        texto: `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`,
        comoUtc: Date.UTC(
            Number(partes.year),
            Number(partes.month) - 1,
            Number(partes.day),
            Number(partes.hour),
            Number(partes.minute),
            Number(partes.second),
        ),
    };
}

/** ISO del backend → valor de un campo datetime-local, en hora de León. */
export function isoALocalLeon(iso?: string | null): string {
    if (!iso) return "";
    const fecha = new Date(iso);
    return Number.isNaN(fecha.getTime()) ? "" : partesEnLeon(fecha).texto;
}

/**
 * Valor de un campo datetime-local → ISO en UTC, leído siempre como hora de León
 * aunque la computadora tenga otra zona horaria. Devuelve null si no existe.
 */
export function localLeonAIso(valor: string): string | null {
    const partes = LOCAL_RE.exec(valor.trim());
    if (!partes) return null;

    const [anio, mes, dia, hora, minuto, segundo] = partes.slice(1).map((p) => Number(p ?? 0));
    const deseado = Date.UTC(anio, mes - 1, dia, hora, minuto, segundo || 0);

    let instante = deseado;
    for (let i = 0; i < 2; i += 1) {
        instante += deseado - partesEnLeon(new Date(instante)).comoUtc;
    }

    // Descarta fechas inexistentes, como el 31 de febrero.
    const fecha = new Date(instante);
    return partesEnLeon(fecha).texto === valor.trim().slice(0, 16) ? fecha.toISOString() : null;
}

const FECHA_HORA = new Intl.DateTimeFormat("es-MX", {
    timeZone: ZONA_LEON,
    hourCycle: "h23",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});

const FECHA_HORA_SEGUNDOS = new Intl.DateTimeFormat("es-MX", {
    timeZone: ZONA_LEON,
    hourCycle: "h23",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
});

/** Fecha legible en hora de León. Los segundos importan en el ranking: deciden los empates. */
export function formatearFechaLeon(iso?: string | null, conSegundos = false): string {
    if (!iso) return "—";
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return "—";
    return (conSegundos ? FECHA_HORA_SEGUNDOS : FECHA_HORA).format(fecha);
}
