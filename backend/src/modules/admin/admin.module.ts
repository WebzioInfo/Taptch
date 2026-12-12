import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminOperationsService } from './admin-operations.service';
import { ActivityLogService } from './activity-log.service';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { UploadsModule } from '../uploads/uploads.module';
import { ProductsModule } from '../products/products.module';

@Module({
  imports: [UploadsModule, ProductsModule],
  controllers: [AdminController],
  providers: [AdminService, AdminOperationsService, ActivityLogService, PermissionsGuard],
  exports: [AdminService, AdminOperationsService, ActivityLogService],
})
export class AdminModule { }
