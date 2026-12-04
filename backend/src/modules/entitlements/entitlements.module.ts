import { Module } from '@nestjs/common';
import { EntitlementsController, PublicPlansController } from './entitlements.controller';
import { EntitlementsService } from './entitlements.service';

@Module({
  controllers: [EntitlementsController, PublicPlansController],
  providers: [EntitlementsService],
  exports: [EntitlementsService],
})
export class EntitlementsModule {}

