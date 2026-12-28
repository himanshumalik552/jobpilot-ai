import 'reflect-metadata';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StorageService } from '../common/storage/storage.service';
import { buildOpenApiDocument } from '../config/openapi.config';
import { ApplicationsController } from '../modules/applications/applications.controller';
import { ApplicationsService } from '../modules/applications/applications.service';
import { Application } from '../modules/applications/entities/application.entity';
import { AuthController } from '../modules/auth/auth.controller';
import { AuthService } from '../modules/auth/auth.service';
import { RefreshToken } from '../modules/auth/entities/refresh-token.entity';
import { CompaniesController } from '../modules/companies/companies.controller';
import { CompaniesService } from '../modules/companies/companies.service';
import { FollowedCompany } from '../modules/companies/entities/followed-company.entity';
import { ExportsController } from '../modules/exports/exports.controller';
import { ExportsService } from '../modules/exports/exports.service';
import { HealthController } from '../modules/health/health.controller';
import { JobsController } from '../modules/jobs/jobs.controller';
import { JobsService } from '../modules/jobs/jobs.service';
import { Notification } from '../modules/notifications/entities/notification.entity';
import { NotificationsController } from '../modules/notifications/notifications.controller';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { Profile } from '../modules/profiles/entities/profile.entity';
import { ProfilesController } from '../modules/profiles/profiles.controller';
import { ProfilesService } from '../modules/profiles/profiles.service';
import { ResumeVersion } from '../modules/resume-versions/entities/resume-version.entity';
import { ResumeVersionsController } from '../modules/resume-versions/resume-versions.controller';
import { ResumeVersionsService } from '../modules/resume-versions/resume-versions.service';
import { Resume } from '../modules/resumes/entities/resume.entity';
import { ResumesController } from '../modules/resumes/resumes.controller';
import { ResumesService } from '../modules/resumes/resumes.service';
import { User } from '../modules/users/entities/user.entity';
import { UsersController } from '../modules/users/users.controller';

async function exportOpenApi() {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ APP_NAME: 'JobPilot AI', NODE_ENV: 'development' })],
      }),
    ],
    controllers: [
      HealthController,
      AuthController,
      UsersController,
      ProfilesController,
      ResumesController,
      ResumeVersionsController,
      JobsController,
      CompaniesController,
      ApplicationsController,
      NotificationsController,
      ExportsController,
    ],
    providers: [
      { provide: AuthService, useValue: {} },
      { provide: ProfilesService, useValue: {} },
      { provide: ResumesService, useValue: {} },
      { provide: ResumeVersionsService, useValue: {} },
      { provide: JobsService, useValue: {} },
      { provide: CompaniesService, useValue: {} },
      { provide: ApplicationsService, useValue: {} },
      { provide: NotificationsService, useValue: {} },
      { provide: ExportsService, useValue: {} },
      { provide: StorageService, useValue: {} },
      { provide: DataSource, useValue: { query: async () => [] } },
      { provide: getRepositoryToken(User), useValue: {} },
      { provide: getRepositoryToken(Profile), useValue: {} },
      { provide: getRepositoryToken(RefreshToken), useValue: {} },
      { provide: getRepositoryToken(Resume), useValue: {} },
      { provide: getRepositoryToken(ResumeVersion), useValue: {} },
      { provide: getRepositoryToken(Application), useValue: {} },
      { provide: getRepositoryToken(FollowedCompany), useValue: {} },
      { provide: getRepositoryToken(Notification), useValue: {} },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();

  const document = buildOpenApiDocument(app);
  const outPath = resolve(__dirname, '..', '..', 'openapi.json');
  writeFileSync(outPath, JSON.stringify(document, null, 2), 'utf-8');
  await app.close();
  console.log(`Exported OpenAPI spec to ${outPath}`);
}

exportOpenApi().catch((err) => {
  console.error('Failed to export OpenAPI spec:', err);
  process.exit(1);
});
