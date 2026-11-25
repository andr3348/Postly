import {
  AiGenerationInvalidResponseError,
  AiGenerationRejectedError,
} from '../../../../src/shared/errors.js';
import { parseGeneratedText } from '../../../../src/modules/generation/application/parse-generated-text.js';
import { OUT_OF_SCOPE_REFUSAL_ES } from '../../../../src/shared/ai-prompt-guardrails.js';

describe('parseGeneratedText', () => {
  it('parsea ideas aunque vengan envueltas en un bloque markdown', () => {
    const text = [
      '```json',
      '{"ideas":[{"title":"Título","angle":"Ángulo","textPlan":"Mensaje y CTA","mediaPlan":"Foto del producto","mediaSource":"REAL","mediaRationale":"Autenticidad","objective":"Dar a conocer el curso","suggestedFormat":"REEL"}]}',
      '```',
    ].join('\n');

    const result = parseGeneratedText('IDEAS', text);

    expect(result.ideas).toHaveLength(1);
    expect(result.ideas?.[0]).toMatchObject({
      title: 'Título',
      mediaSource: 'REAL',
      objective: 'Dar a conocer el curso',
      suggestedFormat: 'REEL',
    });
  });

  it('parsea variantes y aplica defaults a campos opcionales', () => {
    const result = parseGeneratedText(
      'COPY',
      JSON.stringify({
        variants: [
          {
            title: 'Titular',
            copy: 'Copy listo',
            hashtags: ['#Marketing'],
            cta: 'Agenda tu llamada',
            mediaPrompt: 'Imagen de una oficina',
            altText: 'Oficina moderna',
          },
        ],
      }),
    );

    expect(result.variants).toHaveLength(1);
    expect(result.variants?.[0]).toMatchObject({
      title: 'Titular',
      copy: 'Copy listo',
      cta: 'Agenda tu llamada',
    });
  });

  it('parsea el brief refinado en modo BRIEF', () => {
    const result = parseGeneratedText(
      'BRIEF',
      JSON.stringify({
        brief:
          'Publicación en Facebook formato feed sobre el lanzamiento de Steam Deck para PC gamers: destacar portabilidad sin sacrificar potencia, tono cercano, CTA a comentar.',
      }),
    );

    expect(result.brief).toContain('Steam Deck');
    expect(result.ideas).toBeUndefined();
    expect(result.variants).toBeUndefined();
  });

  it('parsea el reply conversacional junto a las ideas', () => {
    const result = parseGeneratedText(
      'IDEAS',
      JSON.stringify({
        reply: 'Aquí van 3 ideas enfocadas en gamers.',
        ideas: [
          {
            title: 'Título',
            angle: 'Ángulo',
            textPlan: 'Mensaje y CTA',
            mediaPlan: 'Foto del producto',
            mediaSource: 'REAL',
            mediaRationale: 'Autenticidad',
            objective: 'Dar a conocer el curso',
            suggestedFormat: 'REEL',
          },
        ],
      }),
    );

    expect(result.reply).toBe('Aquí van 3 ideas enfocadas en gamers.');
    expect(result.ideas).toHaveLength(1);
  });

  it('rechaza JSON inválido con un error reintentable', () => {
    expect(() =>
      parseGeneratedText('COPY', 'esto no es json', 'gemini-3.8-flash'),
    ).toThrow(AiGenerationInvalidResponseError);

    try {
      parseGeneratedText('COPY', 'esto no es json', 'gemini-3.8-flash');
    } catch (error) {
      expect(error).toMatchObject({
        code: 'GEMINI_INVALID_RESPONSE',
        retryable: true,
        model: 'gemini-3.8-flash',
      });
      return;
    }
    throw new Error('Se esperaba un error de respuesta inválida');
  });

  it('atribuye la respuesta inválida al proveedor compatible con OpenAI', () => {
    try {
      parseGeneratedText(
        'COPY',
        'esto no es json',
        'backup-model',
        'OPENAI_COMPATIBLE',
      );
    } catch (error) {
      expect(error).toMatchObject({
        code: 'OPENAI_COMPATIBLE_INVALID_RESPONSE',
        provider: 'OPENAI_COMPATIBLE',
        retryable: true,
        model: 'backup-model',
      });
      return;
    }
    throw new Error('Se esperaba un error de respuesta inválida');
  });

  it('rechaza una respuesta sin variantes', () => {
    expect(() => parseGeneratedText('COPY', '{"ideas":[]}')).toThrow(
      AiGenerationInvalidResponseError,
    );
  });

  it('convierte un refusal fuera de alcance en error visible no reintentable', () => {
    const text = JSON.stringify({
      refusal:
        'Solo puedo ayudarte con contenido de marketing para Postly.',
    });

    for (const mode of ['IDEAS', 'COPY', 'BRIEF'] as const) {
      try {
        parseGeneratedText(mode, text, 'gemini-3.8-flash');
      } catch (error) {
        expect(error).toBeInstanceOf(AiGenerationRejectedError);
        expect(error).toMatchObject({
          code: 'AI_OUT_OF_SCOPE',
          message: OUT_OF_SCOPE_REFUSAL_ES,
          retryable: false,
          model: 'gemini-3.8-flash',
        });
        continue;
      }
      throw new Error(`Se esperaba un rechazo visible en modo ${mode}`);
    }
  });

  it('normaliza un refusal largo al mensaje fijo en español', () => {
    const text = JSON.stringify({ refusal: 'x'.repeat(2000) });

    try {
      parseGeneratedText('COPY', text, 'gemini-3.8-flash');
    } catch (error) {
      expect(error).toBeInstanceOf(AiGenerationRejectedError);
      expect(error).toMatchObject({
        code: 'AI_OUT_OF_SCOPE',
        message: OUT_OF_SCOPE_REFUSAL_ES,
      });
      return;
    }
    throw new Error('Se esperaba un rechazo visible');
  });

  it('rechaza variantes sin mediaPrompt para no enviar copy español a fal', () => {
    expect(() =>
      parseGeneratedText(
        'COPY',
        JSON.stringify({
          variants: [
            {
              title: 'Titular',
              copy: 'Copy en español',
              hashtags: [],
              cta: '',
              mediaPrompt: '',
              altText: '',
            },
          ],
        }),
      ),
    ).toThrow(AiGenerationInvalidResponseError);
  });
});
