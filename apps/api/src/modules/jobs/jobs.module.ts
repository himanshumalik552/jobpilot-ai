import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobSourcesModule } from '../job-sources/job-sources.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { ResumesModule } from '../resumes/resumes.module';
import { Job } from './entities/job.entity';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [TypeOrmModule.forFeature([Job]), JobSourcesModule, ProfilesModule, ResumesModule],
  controllers: [JobsController],
  providers: [JobsService],
  exports: [JobsService, TypeOrmModule],
})
export class JobsModule {}
