import { Inject, Injectable } from '@nestjs/common';
import { CONNECTED_ACCOUNTS_REPOSITORY, type ConnectedAccountsRepository } from '../domain/ports/connected-accounts.repository.js';
import { BRANDS_REPOSITORY, type BrandsRepository } from '../../brand/domain/ports/brands.repository.js';
import type { ConnectedAccount } from '../domain/connected-account.entity.js';
import { BrandNotFoundError } from '../../../shared/errors.js';
import { RefreshLinkedInTokenUseCase } from './refresh-linkedin-token.use-case.js';

@Injectable()
export class GetAccountsUseCase {
  constructor(
    @Inject(CONNECTED_ACCOUNTS_REPOSITORY)
    private readonly accountsRepository: ConnectedAccountsRepository,
    @Inject(BRANDS_REPOSITORY)
    private readonly brandsRepository: BrandsRepository,
    private readonly refreshLinkedIn: RefreshLinkedInTokenUseCase,
  ) {}

  async execute(brandId: string): Promise<ConnectedAccount[]> {
    const brand = await this.brandsRepository.findById(brandId);
    if (brand === null) {
      throw new BrandNotFoundError(brandId);
    }
    // Renovación perezosa: la UI ve el estado real del token de LinkedIn.
    await this.refreshLinkedIn.executeForBrand(brandId, ['LINKEDIN']);
    return this.accountsRepository.findAllByBrand(brandId);
  }
}
