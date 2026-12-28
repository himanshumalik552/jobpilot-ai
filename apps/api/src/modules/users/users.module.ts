import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from '../applications/entities/application.entity';
import { FollowedCompany } from '../companies/entities/followed-company.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { Profile } from '../profiles/entities/profile.entity';
import { ResumeVersion } from '../resume-versions/entities/resume-version.entity';
import { Resume } from '../resumes/entities/resume.entity';
import { User } from './entities/user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Profile,
      Resume,
      ResumeVersion,
      Application,
      FollowedCompany,
      Notification,
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule {}
