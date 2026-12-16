import { Module } from '@nestjs/common';
import { ProfilesController, PublicCompanyVCardController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { LeadsModule } from '../leads/leads.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [LeadsModule, EntitlementsModule],
  controllers: [ProfilesController, PublicCompanyVCardController],
  providers: [ProfilesService],
  exports: [ProfilesService],
})
export class ProfilesModule {}

