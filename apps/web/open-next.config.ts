import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Configuración mínima para la demo. No usamos ISR ni el cache incremental de
 * R2: las vistas del dashboard son dinámicas y el cache de datos vive en el
 * backend (Supabase/Analytics).
 */
export default defineCloudflareConfig({});
