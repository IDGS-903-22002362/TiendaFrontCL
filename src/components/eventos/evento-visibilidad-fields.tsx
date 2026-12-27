"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { EventoUsuario, EventoVisibilidad } from "@/lib/api/eventos";
import { searchClubUsers } from "@/lib/api/users";
import { mensajeErrorEvento } from "@/lib/eventos/presentacion";

const DESCRIPCIONES: Record<EventoVisibilidad, string> = {
    publico: "Cualquier usuario de la app podrá ver el evento y participar.",
    restringido: "Solo las personas de la lista verán el evento y podrán participar.",
};

type EventoVisibilidadFieldsProps = {
    visibilidad: EventoVisibilidad;
    usuarios: EventoUsuario[];
    onVisibilidadChange: (value: EventoVisibilidad) => void;
    onUsuariosChange: (usuarios: EventoUsuario[]) => void;
    error?: string;
    disabled?: boolean;
};

/** El mismo funcionamiento y el mismo buscador que la visibilidad de Rewards. */
export function EventoVisibilidadFields({
    visibilidad,
    usuarios,
    onVisibilidadChange,
    onUsuariosChange,
    error,
    disabled,
}: EventoVisibilidadFieldsProps) {
    const [busqueda, setBusqueda] = useState("");
    const [resultados, setResultados] = useState<EventoUsuario[]>([]);
    const [buscando, setBuscando] = useState(false);
    const [aviso, setAviso] = useState<string | null>(null);

    const buscar = async () => {
        const termino = busqueda.trim();
        setResultados([]);
        if (termino.length < 2) {
            setAviso("Escribe al menos 2 caracteres.");
            return;
        }

        setBuscando(true);
        setAviso(null);
        try {
            const { data = [] } = await searchClubUsers(termino);
            setResultados(data);
            if (data.length === 0) setAviso("No hay usuarios con ese nombre, correo o UID.");
        } catch (causa) {
            setAviso(mensajeErrorEvento(causa));
        } finally {
            setBuscando(false);
        }
    };

    return (
        <div className="space-y-4 rounded-md border p-4">
            <div className="space-y-2">
                <Label htmlFor="eventoVisibilidad">Visibilidad</Label>
                <Select
                    value={visibilidad}
                    onValueChange={(value) => onVisibilidadChange(value as EventoVisibilidad)}
                    disabled={disabled}
                >
                    <SelectTrigger id="eventoVisibilidad">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="publico">Todos los usuarios</SelectItem>
                        <SelectItem value="restringido">Solo usuarios seleccionados</SelectItem>
                    </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{DESCRIPCIONES[visibilidad]}</p>
            </div>

            {visibilidad === "restringido" ? (
                <>
                    <div className="space-y-2">
                        <Label htmlFor="eventoUsuario">Buscar usuarios</Label>
                        <div className="flex gap-2">
                            <Input
                                id="eventoUsuario"
                                placeholder="Nombre, correo o UID"
                                value={busqueda}
                                onChange={(event) => {
                                    setAviso(null);
                                    setBusqueda(event.target.value);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key !== "Enter") return;
                                    event.preventDefault();
                                    void buscar();
                                }}
                                disabled={disabled || buscando}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void buscar()}
                                disabled={disabled || buscando}
                            >
                                {buscando ? "Buscando..." : "Buscar"}
                            </Button>
                        </div>
                        {aviso ? <p className="text-xs text-destructive">{aviso}</p> : null}
                        {resultados.length > 0 ? (
                            <ul className="max-h-64 space-y-2 overflow-y-auto" aria-label="Resultados">
                                {resultados.map((usuario) => {
                                    const agregado = usuarios.some(({ uid }) => uid === usuario.uid);
                                    return (
                                        <li
                                            key={usuario.uid}
                                            className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                                        >
                                            <DatosUsuario usuario={usuario} />
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={disabled || agregado}
                                                onClick={() => onUsuariosChange([...usuarios, usuario])}
                                            >
                                                {agregado ? "Agregado" : "Agregar"}
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : null}
                    </div>

                    <div className="space-y-2">
                        <p className="text-sm font-medium">
                            Usuarios autorizados ({usuarios.length})
                        </p>
                        {usuarios.length > 0 ? (
                            <ul className="max-h-64 space-y-2 overflow-y-auto" aria-label="Usuarios autorizados">
                                {usuarios.map((usuario) => (
                                    <li
                                        key={usuario.uid}
                                        className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2 text-sm"
                                    >
                                        <DatosUsuario usuario={usuario} />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            disabled={disabled}
                                            aria-label={`Quitar a ${usuario.nombre || usuario.uid}`}
                                            onClick={() =>
                                                onUsuariosChange(
                                                    usuarios.filter(({ uid }) => uid !== usuario.uid),
                                                )
                                            }
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-xs text-destructive">
                                Selecciona al menos un usuario autorizado.
                            </p>
                        )}
                        {error && usuarios.length > 0 ? (
                            <p className="text-xs text-destructive">{error}</p>
                        ) : null}
                    </div>
                </>
            ) : null}
        </div>
    );
}

function DatosUsuario({ usuario }: { usuario: EventoUsuario }) {
    return (
        <span className="min-w-0">
            <span className="block font-medium">{usuario.nombre || "Sin nombre"}</span>
            <span className="block break-all text-xs text-muted-foreground">
                {usuario.email || "Sin correo"} · {usuario.uid}
            </span>
        </span>
    );
}
