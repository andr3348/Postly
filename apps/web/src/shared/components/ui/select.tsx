import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

/**
 * Select nativo único (sin librería de desplegables). Misma piel que
 * `Input`: 44px en formularios y variante `sm` compacta de 36px para
 * filtros. El fondo sólido (tarjeta) en vez de transparente hace legibles
 * las opciones del menú nativo en oscuro. La flecha sigue siendo la del
 * sistema operativo, como hasta ahora.
 */
const selectVariants = cva(
  "w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 text-[#151717] focus:border-[#2d79f3] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white",
  {
    variants: {
      size: {
        default: "h-11 text-sm",
        sm: "h-9 border border-[#ecedec] text-xs font-medium text-gray-700 dark:border-[#2d374e] dark:bg-[#2c364d] dark:text-gray-200",
      },
    },
    defaultVariants: { size: "default" },
  }
)

function Select({
  className,
  size,
  ...props
}: Omit<React.ComponentProps<"select">, "size"> &
  VariantProps<typeof selectVariants>) {
  return (
    <select
      data-slot="select"
      className={cn(selectVariants({ size }), className)}
      {...props}
    />
  )
}

export { Select, selectVariants }
