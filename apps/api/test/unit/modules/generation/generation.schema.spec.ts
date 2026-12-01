import { generateMediaSchema } from '../../../../src/modules/generation/presentation/schemas/generation.schema.js';

const BASE_VIDEO = {
  brandId: 'brand-1',
  prompt: 'Video del lanzamiento',
  mediaType: 'VIDEO',
};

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
