import { Module } from '@nestjs/common';
import { SupportService } from './support.service';
import {
  SupportController,
  UserTicketsController,
} from './support.controller';
import { DatabaseModule } from '../../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [SupportController, UserTicketsController],
  providers: [SupportService],
  exports: [SupportService],
})
export class SupportModule { }

