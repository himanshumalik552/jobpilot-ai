import { Module } from '@nestjs/common';
import { ResumeVersionsModule } from '../resume-versions/resume-versions.module';
import { ExportsController } from './exports.controller';
import { ExportsService } from './exports.service';

@Module({
  imports: [ResumeVersionsModule],
  controllers: [ExportsController],
  providers: [ExportsService],
})
export class ExportsModule {}
