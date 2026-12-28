import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Job } from '../jobs/entities/job.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { ResumesModule } from '../resumes/resumes.module';
import { ResumeVersion } from './entities/resume-version.entity';
import { ResumeVersionsController } from './resume-versions.controller';
import { ResumeVersionsService } from './resume-versions.service';

@Module({
  imports: [TypeOrmModule.forFeature([ResumeVersion, Job]), ResumesModule, ProfilesModule],
  controllers: [ResumeVersionsController],
  providers: [ResumeVersionsService],
  exports: [ResumeVersionsService, TypeOrmModule],
})
export class ResumeVersionsModule {}
