import type { CreatePromptTemplateData } from './ports/prompt-templates.repository.js';

export type DefaultPromptTemplate = Omit<
  CreatePromptTemplateData,
  'brandId' | 'sortOrder'
>;

/**
 * Base templates assigned to every new brand. They are editable and serve as
 * a starting point for the most common content types.
 * User-facing name/description stay in Spanish; textPrompt/mediaPrompt
 * instructions stay in English for the model.
 */
export const DEFAULT_PROMPT_TEMPLATES: readonly DefaultPromptTemplate[] = [
  {
    name: 'Lanzamiento de producto o servicio',
    category: 'Lanzamiento',
    description:
      'Anuncia algo nuevo destacando el beneficio principal y para quién es.',
    textPrompt: [
      'Open with a clear hook and a concrete benefit for the audience.',
      'Explain in 2 or 3 ideas who it is for and what problem it solves.',
      'Close with a direct call to action.',
      'Do not invent prices, dates, availability, or results.',
    ].join(' '),
    mediaPrompt: [
      'Advertising photograph or video of the product or service in use, with a real person interacting with it naturally.',
      'Clean composition with the product as the hero and generous negative space for the caption overlay.',
      'Soft natural lighting, moderate depth of field, and visible material texture.',
      'Use the brand colors as accents in the scene, not as a flat color filter.',
      'If video, plan a short sequence: product reveal, natural usage gesture, and a final frame with space for text.',
      'No words, logos, or watermarks rendered inside the image.',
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
      'Communicate the promotion with a concrete benefit and a reason to act now.',
      'Use moderate urgency without pressure or exaggeration.',
      'Include a clear call to action.',
      'Do not invent discounts, prices, dates, or conditions.',
    ].join(' '),
    mediaPrompt: [
      'Bold advertising composition with the product or service as the absolute hero.',
      'Carefully art-directed background with intentional contrast between the brand palette and one visual accent that guides the eye.',
      'Close-up or medium shot, directional lighting, and soft shadows that add volume.',
      'Leave a clean, stable area for the main promotional message.',
      'If video, use slow camera movement and a final frame that lets the message breathe.',
      'No text, prices, badges, or logos rendered inside the piece.',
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
      'Share one actionable tip related to the brand.',
      'Structure it as a short tip with 2 or 3 concrete steps.',
      'Use a close, clear tone without unnecessary jargon.',
      'Close by inviting the audience to save or share the post.',
      'Do not invent data, statistics, or sources.',
    ].join(' '),
    mediaPrompt: [
      'Simple educational visual that supports the tip, with a concrete object or gesture as a metaphor.',
      'Ordered close-up composition, clean background, and soft lighting that clearly separates the subject.',
      'Use the brand palette in small details and leave negative space for a short title.',
      'If video, plan a brief explanatory sequence of 2 or 3 easy-to-follow shots.',
      'No text, numbers, or icons rendered inside the image.',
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
      'Present an experience or success story with a before and after.',
      'Tell the initial situation, the solution, and the result in a close, credible way.',
      'Use only information provided by the brand; do not invent testimonials, figures, or results.',
      'Close with an invitation to learn more or get in touch.',
    ].join(' '),
    mediaPrompt: [
      'Authentic portrait or scene of a person using the product or service in an everyday environment.',
      'Natural expression, relaxed posture, and optional eye contact; avoid stiff stock-photo poses.',
      'Warm, soft lighting, shallow depth of field, and a background with real texture.',
      'Composition with negative space for a short testimonial line and accents from the brand palette.',
      'No text, quotation marks, or logos rendered inside the image.',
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
      'Announce the event with a clear hook and describe what the audience will learn or experience.',
      'Include date, time, location, and registration only if the brand provides them; if missing, do not invent them.',
      'Close with a call to action to register or confirm attendance.',
    ].join(' '),
    mediaPrompt: [
      'Visual that captures the event atmosphere: venue, lighting, people interacting, and details of the place.',
      'Wide or medium composition with depth, ambient lighting, and accents from the brand palette.',
      'Leave a clean, stable area where the key event details can be overlaid.',
      'If video, show a brief, dynamic invitation with smooth camera movement and a closing frame with space for text.',
      'No dates, times, addresses, or logos rendered inside the image.',
    ].join(' '),
    defaultFormat: 'FEED',
    defaultMediaType: 'IMAGE',
  },
];
