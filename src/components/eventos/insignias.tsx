import { Badge } from "@/components/ui/badge";
import type { EventoFase, Partida } from "@/lib/api/eventos";
import { FASE_DESCRIPCIONES, FASE_LABELS, partidaEstadoLabel } from "@/lib/eventos/presentacion";

const VERDE = "whitespace-nowrap bg-green-100 text-green-800 hover:bg-green-100";
const AMBAR = "whitespace-nowrap border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-50";

export function FaseBadge({ fase }: { fase: EventoFase }) {
    const className =
        fase === "en_curso" ? VERDE : fase === "en_cierre" ? AMBAR : "whitespace-nowrap";
    const variant = fase === "programado" ? "default" : fase === "inactivo" ? "secondary" : "outline";
    return (
        <Badge variant={variant} className={className} title={FASE_DESCRIPCIONES[fase]}>
            {FASE_LABELS[fase]}
        </Badge>
    );
}

export function PartidaBadge({ partida }: { partida: Pick<Partida, "estado" | "validacion"> }) {
    const validacion = partida.validacion?.estado;
    return (
        <Badge
            variant={
                validacion === "rechazada" ? "destructive" : validacion ? "default" : "secondary"
            }
            className={
                validacion === "valida"
                    ? VERDE
                    : validacion === "sospechosa"
                      ? AMBAR
                      : "whitespace-nowrap"
            }
        >
            {partidaEstadoLabel(partida)}
        </Badge>
    );
}
