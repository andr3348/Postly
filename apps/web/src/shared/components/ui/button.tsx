import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * Botón único del frontend. Reemplaza las cadenas repetidas a mano:
 * - `primary`: negro institucional actual, con inversión a blanco en oscuro
 *   aplicada siempre (antes faltaba en varias vistas).
 * - `danger` / `success`: semánticos, conservan su color actual.
 * - `secondary`: cancelar/volver (texto plano sobre hover).
 * - `outline`: acción secundaria con borde (p. ej. "Ver publicación").
 * - `ghost` / `dangerGhost`: acciones de tarjeta sin fondo.
 * Los tamaños conservan las alturas ya usadas: 36 (tarjetas), 42 (encabezados)
 * y 44 (formularios). No fuerza `type`: quien reemplaza debe conservar el
 * `type="submit"`/`type="button"` original.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d79f3]/60 disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-[#151717] text-white hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200",
        secondary:
          "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e]",
        outline:
          "border border-gray-200 bg-white text-[#083A3D] hover:border-gray-400 dark:border-slate-600 dark:bg-[#232a3e] dark:text-white dark:hover:border-slate-400",
        danger: "bg-red-600 text-white hover:bg-red-700",
        success: "bg-emerald-600 text-white hover:bg-emerald-700",
        ghost:
          "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e]",
        dangerGhost:
          "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40",
      },
      size: {
        sm: "h-9 px-4 text-xs",
        md: "h-[42px] px-5 text-sm",
        lg: "h-11 px-6 text-sm",
        iconSm: "h-8 w-8 p-0",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
