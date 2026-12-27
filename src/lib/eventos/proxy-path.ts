/** Codifica cada segmento: un identificador nunca puede cambiar la ruta del backend. */
export function eventosBackendPath(path?: string[]): string {
    if (!path || path.length === 0) {
        return "/api/eventos";
    }

    return `/api/eventos/${path.map((segmento) => encodeURIComponent(segmento)).join("/")}`;
}

export function esExportacion(path?: string[]): boolean {
    return path?.length === 2 && path[1] === "exportar";
}
