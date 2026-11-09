import Link from "next/link";

/**
 * 404 global: rutas sin coincidencia (p. ej. vistas planificadas en
 * `docs/frontend.md` §4 aún sin página). Mensaje intencional, no genérico.
 */
export default function NotFound() {
  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-base font-semibold text-foreground mb-1">
          Vista en construcción
        </p>
        <p className="text-xs text-muted-foreground mb-5">
          Esta sección sigue el mapa de vistas de la documentación.
        </p>
        <Link
          href="/dashboard"
          className="inline-block bg-primary text-primary-foreground text-sm font-medium rounded-[10px] px-6 py-2.5 hover:bg-primary/90 transition-colors duration-200"
        >
          Volver al resumen
        </Link>
      </div>
    </div>
  );
}
