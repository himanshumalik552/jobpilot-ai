import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobSourceLog } from './entities/job-source-log.entity';
import { JobSourcesService } from './job-sources.service';
import { AdzunaJobSource } from './sources/adzuna.source';
import { AshbyJobSource } from './sources/ashby.source';
import { GreenhouseJobSource } from './sources/greenhouse.source';
import { JoobleJobSource } from './sources/jooble.source';
import { JSearchJobSource } from './sources/jsearch.source';
import { JsonLdJobSource } from './sources/json-ld.source';
import { LeverJobSource } from './sources/lever.source';
import { SmartRecruitersJobSource } from './sources/smartrecruiters.source';
import { WorkableJobSource } from './sources/workable.source';

@Module({
  imports: [TypeOrmModule.forFeature([JobSourceLog])],
  providers: [
    AdzunaJobSource,
    JoobleJobSource,
    JSearchJobSource,
    GreenhouseJobSource,
    LeverJobSource,
    WorkableJobSource,
    AshbyJobSource,
    SmartRecruitersJobSource,
    JsonLdJobSource,
    JobSourcesService,
  ],
  exports: [JobSourcesService, TypeOrmModule],
})
export class JobSourcesModule {}
