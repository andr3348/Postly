import {
  generateCopySchema,
  generateMediaSchema,
} from '../../../../src/modules/generation/presentation/schemas/generation.schema.js';

const BASE_VIDEO = {
  brandId: 'brand-1',
  prompt: 'Video del lanzamiento',
  mediaType: 'VIDEO',
};

const BASE_COPY = {
  brandId: 'brand-1',
  prompt: 'Anuncio de feed',
  platform: 'FACEBOOK',
  format: 'FEED',
};

const PREVIOUS_VARIANT = {
  title: 'Título anterior',
  copy: 'Copy anterior',
  hashtags: ['#Marketing'],
  cta: 'Inscríbete',
  mediaPrompt: 'A bright classroom workshop scene.',
  altText: 'Personas en taller',
};

describe('generateCopySchema', () => {
  it('acepta feedback y variantes previas para corregir el copy', () => {
    const parsed = generateCopySchema.safeParse({
      ...BASE_COPY,
      feedback: '  Más corto y con tono cercano  ',
      previousVariants: [PREVIOUS_VARIANT],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.feedback).toBe('Más corto y con tono cercano');
      expect(parsed.data.previousVariants).toHaveLength(1);
    }
  });

  it('permite refinar sin brief si hay variantes previas', () => {
    const parsed = generateCopySchema.safeParse({
      brandId: 'brand-1',
      feedback: 'Más corto',
      previousVariants: [PREVIOUS_VARIANT],
    });

    expect(parsed.success).toBe(true);
  });

  it('acepta un borrador previo sin mediaPrompt ni hashtags', () => {
    const parsed = generateCopySchema.safeParse({
      brandId: 'brand-1',
      feedback: 'Más corto',
      previousVariants: [
        { title: 'Borrador actual', copy: 'Texto actual del borrador' },
      ],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.previousVariants?.[0]?.mediaPrompt).toBe('');
    }
  });

  it('exige brief o plantilla cuando no hay variantes previas', () => {
    expect(generateCopySchema.safeParse({ brandId: 'brand-1' }).success).toBe(
      false,
    );
    expect(
      generateCopySchema.safeParse({ ...BASE_COPY, prompt: '   ' }).success,
    ).toBe(false);
  });

  it('rechaza feedback vacío y demasiadas variantes previas', () => {
    expect(
      generateCopySchema.safeParse({ ...BASE_COPY, feedback: '   ' }).success,
    ).toBe(false);
    expect(
      generateCopySchema.safeParse({
        ...BASE_COPY,
        previousVariants: Array.from({ length: 6 }, () => PREVIOUS_VARIANT),
      }).success,
    ).toBe(false);
  });
});

describe('generateMediaSchema', () => {
  it('acepta duración, aspecto y prompt negativo válidos para video', () => {
    const parsed = generateMediaSchema.safeParse({
      ...BASE_VIDEO,
      format: 'FEED',
      duration: 12,
      aspectRatio: '16:9',
      negativePrompt: 'texto, logos',
    });

    expect(parsed.success).toBe(true);
  });

  it('rechaza una duración fuera del rango 3–15', () => {
    expect(
      generateMediaSchema.safeParse({ ...BASE_VIDEO, duration: 2 }).success,
    ).toBe(false);
    expect(
      generateMediaSchema.safeParse({ ...BASE_VIDEO, duration: 16 }).success,
    ).toBe(false);
    expect(
      generateMediaSchema.safeParse({ ...BASE_VIDEO, duration: 5.5 }).success,
    ).toBe(false);
  });

  it('rechaza opciones de video cuando la media es imagen', () => {
    const parsed = generateMediaSchema.safeParse({
      brandId: 'brand-1',
      prompt: 'Foto',
      mediaType: 'IMAGE',
      duration: 10,
    });

    expect(parsed.success).toBe(false);
  });

  it('acepta un prompt negativo vacío en imagen porque equivale a omitirlo', () => {
    const parsed = generateMediaSchema.safeParse({
      brandId: 'brand-1',
      prompt: 'Foto',
      mediaType: 'IMAGE',
      negativePrompt: '   ',
    });

    expect(parsed.success).toBe(true);
  });

  it('exige 9:16 cuando el formato es REEL', () => {
    expect(
      generateMediaSchema.safeParse({
        ...BASE_VIDEO,
        format: 'REEL',
        aspectRatio: '16:9',
      }).success,
    ).toBe(false);
    expect(
      generateMediaSchema.safeParse({
        ...BASE_VIDEO,
        format: 'REEL',
        aspectRatio: '9:16',
      }).success,
    ).toBe(true);
  });

  it('exige mediaType VIDEO cuando el formato es REEL', () => {
    expect(
      generateMediaSchema.safeParse({
        brandId: 'brand-1',
        prompt: 'Portada vertical',
        mediaType: 'IMAGE',
        format: 'REEL',
      }).success,
    ).toBe(false);
  });
});
