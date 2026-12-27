import { NextRequest } from "next/server";
import { eventosBackendPath, esExportacion } from "@/lib/eventos/proxy-path";
import { proxyToBackend } from "@/lib/server/backend-client";

type Contexto = { params: Promise<{ path?: string[] }> };

async function forward(request: NextRequest, context: Contexto) {
    const { path } = await context.params;

    return proxyToBackend({
        request,
        backendPath: eventosBackendPath(path),
        requireAuth: true,
        // El CSV se entrega tal cual; el proxy convierte en JSON todo lo demás.
        rawResponse: request.method === "GET" && esExportacion(path),
    });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const DELETE = forward;
