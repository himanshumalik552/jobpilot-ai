import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsModule } from '../jobs/jobs.module';
import { UsersModule } from '../users/users.module';
import { EmailService } from './email.service';
import { Notification } from './entities/notification.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [TypeOrmModule.forFeature([Notification]), JobsModule, UsersModule],
  controllers: [NotificationsController],
  providers: [EmailService, NotificationsService],
  exports: [NotificationsService, EmailService, TypeOrmModule],
})
export class NotificationsModule {}
