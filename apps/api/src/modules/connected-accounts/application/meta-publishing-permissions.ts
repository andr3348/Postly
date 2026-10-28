import { MetaOAuthError } from '../../../shared/errors.js';
import type { MetaPageAsset } from '../domain/meta-oauth.entity.js';

/**
 * Tareas de Page que permiten crear publicaciones. `PROFILE_PLUS_*` cubre las
 * tareas de la experiencia nueva de Pages; si Meta no devuelve `tasks`, no se
 * bloquea la conexión (el token se valida igual con `debug_token`).
 */
const PROFILE_PLUS_TASK_PREFIX = 'PROFILE_PLUS_';

const FACEBOOK_PUBLISH_SCOPE = 'pages_manage_posts';
// `instagram_basic` no se exige aquí: hay casos conocidos en los que
// debug_token no lo lista aunque esté concedido. La publicación sí depende de
// `instagram_content_publish`.
const INSTAGRAM_SCOPES = ['instagram_content_publish'] as const;

/**
 * Valida lo que ya está disponible en el flujo OAuth antes de guardar una
 * Page. Evita que la conexión parezca exitosa y falle después al publicar.
 */
export function assertPageCanPublish(
  page: MetaPageAsset,
  scopes: readonly string[],
): void {
  if (page.tasks.length > 0 && !page.tasks.some(isPublishTask)) {
    throw new MetaOAuthError(
      'META_PAGE_PERMISSION',
      'La página no tiene permiso para publicar. Pide a su administrador la tarea MANAGE o CREATE_CONTENT (o PROFILE_PLUS_*) e inténtalo de nuevo.',
    );
  }

  if (scopes.length > 0 && !scopes.includes(FACEBOOK_PUBLISH_SCOPE)) {
    throw new MetaOAuthError(
      'META_PAGE_PERMISSION',
      'La conexión no incluye el permiso pages_manage_posts. Vuelve a conectar Meta y acepta el permiso de publicación.',
    );
  }
}

/**
 * Instagram reutiliza el Page token de Facebook. Se valida el `scope`
 * guardado (si existe) antes de intentar leer la cuenta profesional.
 */
export function assertInstagramCanPublish(scope: string | null): void {
  if (scope === null || scope.trim() === '') {
    return;
  }

  const granted = new Set(
    scope
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry !== ''),
  );
  const missing = INSTAGRAM_SCOPES.filter((entry) => !granted.has(entry));
  if (missing.length > 0) {
    throw new MetaOAuthError(
      'META_PAGE_PERMISSION',
      `La conexión no incluye el permiso de Instagram (${missing.join(', ')}). Vuelve a conectar Facebook y acepta todos los permisos.`,
    );
  }
}

function isPublishTask(task: string): boolean {
  return task === 'MANAGE' || task === 'CREATE_CONTENT' || task.startsWith(PROFILE_PLUS_TASK_PREFIX);
}
