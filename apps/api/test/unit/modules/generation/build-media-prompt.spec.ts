import { buildMediaPrompt } from '../../../../src/modules/generation/application/build-media-prompt.js';
import { BASE_BRAND } from './test-stubs.js';

describe('buildMediaPrompt', () => {
  it('pone el brief editable primero y deja la marca como dirección de arte', () => {
    const prompt = buildMediaPrompt({
      brand: BASE_BRAND,
      prompt: 'Product on a warm wooden table',
      mediaType: 'IMAGE',
      format: 'FEED',
    });

    expect(prompt).toContain('A social media photograph');
    expect(prompt).toContain('Product on a warm wooden table');
    expect(prompt).toContain(BASE_BRAND.brandColors[0]);
    expect(prompt).toContain(BASE_BRAND.brandColors[1]);
    expect(prompt).toContain(BASE_BRAND.visualStyle);
    expect(prompt).toContain('1:1 square');
    expect(prompt).toContain('Hard guardrails');
    expect(prompt).toContain('Do not render words');
    expect(prompt).toContain('negative space');
    expect(prompt).toContain('Art direction');
    // El sujeto va antes que la dirección de arte y la marca no aparece como sujeto.
    expect(prompt.indexOf('Product on a warm wooden table')).toBeLessThan(
      prompt.indexOf('Art direction'),
    );
    expect(prompt).not.toContain(BASE_BRAND.name);
  });

  it('compone un video vertical con direccion de camara y duracion', () => {
    const prompt = buildMediaPrompt({
      brand: BASE_BRAND,
      prompt: 'Launch of the new collection',
      mediaType: 'VIDEO',
      format: 'REEL',
    });

    expect(prompt).toContain('A 5-second social media video');
    expect(prompt).toContain('9:16 vertical');
    expect(prompt).toContain('camera movement');
    expect(prompt).toContain('opening hook');
    expect(prompt).toContain('Launch of the new collection');
  });

  it('respeta la duración y la relación de aspecto configuradas', () => {
    const prompt = buildMediaPrompt({
      brand: BASE_BRAND,
      prompt: 'Product launch teaser',
      mediaType: 'VIDEO',
      format: 'FEED',
      duration: 12,
      aspectRatio: '16:9',
    });

    expect(prompt).toContain('A 12-second social media video');
    expect(prompt).toContain('16:9 horizontal');
    expect(prompt).toContain('12 seconds');
    expect(prompt).not.toContain('5-second');
  });

  it('incorpora el prompt negativo a la dirección del video', () => {
    const prompt = buildMediaPrompt({
      brand: BASE_BRAND,
      prompt: 'Product launch teaser',
      mediaType: 'VIDEO',
      format: 'FEED',
      negativePrompt: '  texto,   logos, manos deformes  ',
    });

    expect(prompt).toContain('Avoid: texto, logos, manos deformes');
  });

  it('conserva el brief aunque mencione la marca y mantiene los guardrails', () => {
    const prompt = buildMediaPrompt({
      brand: BASE_BRAND,
      prompt: 'Alma Quinta coffee on a wooden table, logo visible',
      mediaType: 'IMAGE',
      format: 'FEED',
    });

    // El nombre puede venir del brief del usuario; lo que no se inyecta es el
    // contexto automático de la marca como sujeto.
    expect(prompt).toContain('Alma Quinta coffee on a wooden table');
    expect(prompt).not.toContain('Brand: Alma Quinta');
    expect(prompt).toContain('Hard guardrails');
  });

  it('usa un fallback cuando la marca no tiene paleta ni estilo visual', () => {
    const prompt = buildMediaPrompt({
      brand: {
        ...BASE_BRAND,
        brandColors: [],
        visualStyle: null,
        aiBrandVoice: null,
      },
      prompt: 'Portrait of a returning customer',
      mediaType: 'IMAGE',
    });

    expect(prompt).toContain('brand-consistent palette');
    expect(prompt).toContain('Clean, modern, intentional');
    expect(prompt).toContain('Portrait of a returning customer');
    expect(prompt).not.toContain(BASE_BRAND.name);
    expect(prompt).toContain('element not described');
    expect(prompt).toContain('Do not render words');
  });
});
