import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BrandNotFoundError,
  InvalidMediaUploadError,
  MediaUploadTooLargeError,
} from '../../../../src/shared/errors.js';
import { UploadMediaUseCase } from '../../../../src/modules/uploads/application/upload-media.use-case.js';
import type { MediaStorage } from '../../../../src/modules/generation/domain/ports/media-storage.port.js';
import { BASE_BRAND, stubBrandsRepository } from '../brand/test-stubs.js';

/** PNG 1x1 válido; file-type lo reconoce por sus magic bytes. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4xQAAAAASUVORK5CYII=',
  'base64',
);

let tempDir: string;

beforeEach(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'postly-upload-test-'));
});

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

async function tempFile(name: string, body: Buffer): Promise<string> {
  const path = join(tempDir, name);
  await writeFile(path, body);
  return path;
}

function fakeStorage() {
  const uploadFromStream = vi.fn(async (input: { key: string; body: AsyncIterable<Uint8Array> }) => {
    for await (const _chunk of input.body) {
      // Consumir el stream como haría R2.
    }
    return `https://cdn.test/${input.key}`;
  });
  return {
    storage: {
      assertConfigured: vi.fn(),
      uploadFromUrl: vi.fn(),
      uploadFromStream,
    } as unknown as MediaStorage,
    uploadFromStream,
  };
}

describe('UploadMediaUseCase', () => {
  it('sube un logo PNG, devuelve la URL y borra el temporal', async () => {
    const path = await tempFile('logo.png', PNG);
    const { storage, uploadFromStream } = fakeStorage();
    const useCase = new UploadMediaUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      storage,
    );

    const result = await useCase.execute({
      kind: 'brand-logo',
      brandId: BASE_BRAND.id,
      file: { path, size: PNG.length, originalName: 'logo.png' },
    });

    expect(result.mediaType).toBe('IMAGE');
    expect(result.contentType).toBe('image/png');
    expect(result.key).toMatch(
      new RegExp(`^brands/${BASE_BRAND.id}/logo/\\d{4}/\\d{2}/[a-f0-9-]+\\.png$`),
    );
    expect(result.url).toBe(`https://cdn.test/${result.key}`);
    expect(uploadFromStream).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: 'image/png',
        contentLength: PNG.length,
        key: result.key,
      }),
    );
    await expect(access(path)).rejects.toThrow();
  });

  it('rechaza un archivo que no es una imagen o video reconocido', async () => {
    const path = await tempFile('notes.txt', Buffer.from('no soy media'));
    const { storage } = fakeStorage();
    const useCase = new UploadMediaUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      storage,
    );

    await expect(
      useCase.execute({
        kind: 'publication-media',
        file: { path, size: 12, originalName: 'notes.txt' },
      }),
    ).rejects.toBeInstanceOf(InvalidMediaUploadError);
    await expect(access(path)).rejects.toThrow();
  });

  it('rechaza un logo que supera los 5 MB', async () => {
    const oversized = Buffer.concat([
      PNG,
      Buffer.alloc(5 * 1024 * 1024),
    ]);
    const path = await tempFile('big.png', oversized);
    const { storage } = fakeStorage();
    const useCase = new UploadMediaUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      storage,
    );

    await expect(
      useCase.execute({
        kind: 'brand-logo',
        file: { path, size: oversized.length, originalName: 'big.png' },
      }),
    ).rejects.toBeInstanceOf(MediaUploadTooLargeError);
  });

  it('rechaza una marca inexistente', async () => {
    const path = await tempFile('logo.png', PNG);
    const { storage } = fakeStorage();
    const useCase = new UploadMediaUseCase(
      stubBrandsRepository({ findById: async () => null }),
      storage,
    );

    await expect(
      useCase.execute({
        kind: 'brand-logo',
        brandId: 'missing',
        file: { path, size: PNG.length, originalName: 'logo.png' },
      }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
    await expect(access(path)).rejects.toThrow();
  });
});
