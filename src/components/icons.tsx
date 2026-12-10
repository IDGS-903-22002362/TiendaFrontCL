import { cn } from "@/lib/utils";
import Image from "next/image";

export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/LOGOGRD.png"
      alt="Tienda Oficial del Club León La Guarida del León"
      width={1365}
      height={1024}
      // Se muestra a máx. 120px de ancho (header en escritorio; footer ~64px). Sin
      // `sizes`, el ancho declarado hacía que se pidiera la variante de 1920–2048px.
      sizes="120px"
      className={cn(className)}
    />
  );
}
