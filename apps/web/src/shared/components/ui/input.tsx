import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

/**
 * Campo de texto único. Solo unifica presentación (borde, foco azul
 * `#2d79f3`, radio y alturas ya usadas); reenvía todas las props nativas.
 * `sm` es la variante compacta (filtros de listado: 36px, texto `xs`).
 * Para `<textarea>` se sigue usando la clase local de cada feature: su
 * altura es intrínseca y no debe igualarse a la de un input.
 */
const inputVariants = cva(
  "w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-transparent px-3 text-[#151717] placeholder:text-gray-400 focus:border-[#2d79f3] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-white dark:placeholder:text-slate-300/80",
  {
    variants: {
      size: {
        default: "h-11 text-sm",
        sm: "h-9 border text-xs font-medium text-gray-700 placeholder:text-gray-400 dark:text-gray-200",
      },
    },
    defaultVariants: { size: "default" },
  }
)

function Input({
  className,
  size,
  ...props
}: Omit<React.ComponentProps<"input">, "size"> &
  VariantProps<typeof inputVariants>) {
  return (
    <input
      data-slot="input"
      className={cn(inputVariants({ size }), className)}
      {...props}
    />
  )
}

export { Input, inputVariants }
