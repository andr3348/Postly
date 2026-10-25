import { Inject, Injectable } from '@nestjs/common';
import type { PublicationMediaPage } from '../domain/publication-media.entity.js';
import {
  PUBLICATIONS_REPOSITORY,
  type PublicationMediaQuery,
  type PublicationsRepository,
} from '../domain/ports/publications.repository.js';

/**
 * Lectura paginada de la biblioteca de medios fal de una marca.
 *
 * No comprueba autorización: el guard global ya exige usuario autenticado y
 * la visibilidad replica la bandeja de publicaciones (toda la marca).
 */
@Injectable()
export class ListMediaLibraryUseCase {
  constructor(
    @Inject(PUBLICATIONS_REPOSITORY) private readonly publications: PublicationsRepository,
  ) {}

  execute(query: PublicationMediaQuery): Promise<PublicationMediaPage> {
    return this.publications.findMediaLibrary(query);
  }
}
