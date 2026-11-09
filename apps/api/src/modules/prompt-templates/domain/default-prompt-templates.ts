import type { CreatePromptTemplateData } from './ports/prompt-templates.repository.js';

export type DefaultPromptTemplate = Omit<
  CreatePromptTemplateData,
  'brandId' | 'sortOrder'
>;

/**
 * Plantillas base que recibe cada marca nueva. Son editables y sirven como
 * punto de partida para los tipos de contenido más comunes.
 */
export const DEFAULT_PROMPT_TEMPLATES: readonly DefaultPromptTemplate[] = [
  {
    name: 'Lanzamiento de producto o servicio',
    category: 'Lanzamiento',
    description:
      'Anuncia algo nuevo destacando el beneficio principal y para quién es.',
    textPrompt: [
      'Presenta el lanzamiento con un gancho claro y un beneficio concreto para la audiencia.',
      'Explica en 2 o 3 ideas para quién es y qué problema resuelve.',
      'Cierra con una llamada a la acción directa.',
      'No inventes precios, fechas, disponibilidad ni resultados.',
    ].join(' '),
    mediaPrompt: [
      'Imagen o video del producto o servicio en uso.',
      'Estilo moderno y limpio, iluminación natural, composición con espacio para texto.',
      'Debe transmitir el beneficio principal sin incluir texto ilegible.',
    ].join(' '),
    defaultFormat: 'FEED',
    defaultMediaType: 'IMAGE',
  },
  {
    name: 'Promoción u oferta',
    category: 'Promoción',
    description:
      'Comunica una oferta con urgencia moderada y una acción clara.',
    textPrompt: [
      'Comunica la promoción con un beneficio concreto y una razón para actuar ahora.',
      'Usa urgencia moderada, sin presionar ni exagerar.',
      'Incluye una llamada a la acción clara.',
      'No inventes descuentos, precios, fechas ni condiciones.',
    ].join(' '),
    mediaPrompt: [
      'Composición visual llamativa con el producto o servicio como protagonista.',
      'Usa colores de marca y deja espacio limpio para el mensaje principal de la oferta.',
      'Estilo publicitario cuidado, sin texto ilegible.',
    ].join(' '),
    defaultFormat: 'FEED',
    defaultMediaType: 'IMAGE',
  },
  {
    name: 'Contenido educativo o tips',
    category: 'Educativo',
    description:
      'Comparte un consejo accionable con tono cercano y sin tecnicismos.',
    textPrompt: [
      'Comparte un consejo accionable relacionado con la marca.',
      'Estructúralo como un tip breve con 2 o 3 pasos concretos.',
      'Usa un tono cercano, claro y sin tecnicismos innecesarios.',
      'Cierra invitando a guardar o compartir la publicación.',
      'No inventes datos, estadísticas ni fuentes.',
    ].join(' '),
    mediaPrompt: [
      'Pieza visual simple y educativa que acompañe el consejo.',
      'Colores de marca, composición ordenada y espacio para un título corto.',
      'Si es video, plantea una secuencia explicativa breve y fácil de seguir.',
    ].join(' '),
    defaultFormat: 'FEED',
    defaultMediaType: 'IMAGE',
  },
  {
    name: 'Testimonio o caso de éxito',
    category: 'Testimonio',
    description:
      'Cuenta una experiencia real sin inventar resultados ni testimonios.',
    textPrompt: [
      'Presenta una experiencia o caso de éxito con un antes y un después.',
      'Cuenta la situación inicial, la solución y el resultado de forma cercana.',
      'Usa solo información proporcionada por la marca; no inventes testimonios, cifras ni resultados.',
      'Cierra con una invitación a conocer más o contactar.',
    ].join(' '),
    mediaPrompt: [
      'Retrato o escena auténtica de una persona usando el producto o servicio.',
      'Estilo natural y aspiracional, sin poses rígidas.',
      'Composición con espacio para una frase breve del testimonio.',
    ].join(' '),
    defaultFormat: 'FEED',
    defaultMediaType: 'IMAGE',
  },
  {
    name: 'Anuncio de evento',
    category: 'Evento',
    description:
      'Anuncia un evento con los datos clave y una llamada a la acción.',
    textPrompt: [
      'Anuncia el evento con un gancho claro y describe qué aprenderá o vivirá la audiencia.',
      'Incluye fecha, hora, lugar y registro solo si la marca los proporciona; si faltan, no los inventes.',
      'Cierra con una llamada a la acción para registrarse o confirmar asistencia.',
    ].join(' '),
    mediaPrompt: [
      'Pieza visual con ambiente del evento y espacio para los datos clave.',
      'Usa colores de marca, tipografía legible y una composición que invite a participar.',
      'Si es video, muestra el ambiente o una invitación breve y dinámica.',
    ].join(' '),
    defaultFormat: 'FEED',
    defaultMediaType: 'IMAGE',
  },
];
