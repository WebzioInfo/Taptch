import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { UserProfileController } from './user-profile.controller';
import { UserProfileService } from './user-profile.service';
import { UploadsModule } from '../uploads/uploads.module';

@Module({
  imports: [UploadsModule],
  controllers: [AuthController, UserProfileController],
  providers: [AuthService, EmailService, UserProfileService],
  exports: [AuthService, UserProfileService],
})
export class AuthModule {}

