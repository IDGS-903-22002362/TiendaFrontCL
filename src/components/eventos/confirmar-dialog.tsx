"use client";

import type { ReactNode } from "react";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type ConfirmarDialogProps = {
    open: boolean;
    titulo: string;
    descripcion: ReactNode;
    accion: string;
    destructiva?: boolean;
    ocupado?: boolean;
    onConfirm: () => void;
    onClose: () => void;
};

/** Se cierra al terminar la acción, no al pulsar: así se ve si falló. */
export function ConfirmarDialog({
    open,
    titulo,
    descripcion,
    accion,
    destructiva,
    ocupado,
    onConfirm,
    onClose,
}: ConfirmarDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={(abierto) => !abierto && !ocupado && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{titulo}</AlertDialogTitle>
                    <AlertDialogDescription>{descripcion}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={ocupado}>Cancelar</AlertDialogCancel>
                    <Button
                        variant={destructiva ? "destructive" : "default"}
                        onClick={onConfirm}
                        disabled={ocupado}
                    >
                        {ocupado ? "Guardando..." : accion}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
