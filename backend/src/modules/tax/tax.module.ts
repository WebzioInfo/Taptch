import { Module } from '@nestjs/common';
import { TaxService } from './tax.service';
import { TaxController } from './tax.controller';
import { AdminTaxController } from './admin-tax.controller';

@Module({
  controllers: [TaxController, AdminTaxController],
  providers: [TaxService],
  exports: [TaxService],
})
export class TaxModule {}
