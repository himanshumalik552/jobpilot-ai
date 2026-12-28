import { config } from 'dotenv';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { shouldUseDatabaseSsl } from '../config/database-ssl';
import { User } from '../modules/users/entities/user.entity';
import { Profile } from '../modules/profiles/entities/profile.entity';
import { RefreshToken } from '../modules/auth/entities/refresh-token.entity';
import { Resume } from '../modules/resumes/entities/resume.entity';
import { ResumeVersion } from '../modules/resume-versions/entities/resume-version.entity';
import { Company } from '../modules/companies/entities/company.entity';
import { FollowedCompany } from '../modules/companies/entities/followed-company.entity';
import { Job } from '../modules/jobs/entities/job.entity';
import { JobSourceLog } from '../modules/job-sources/entities/job-source-log.entity';
import { Application } from '../modules/applications/entities/application.entity';
import { Notification } from '../modules/notifications/entities/notification.entity';

config({ path: '.env' });
config({ path: '../../.env' });

const databaseUrl =
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL ??
  'postgresql://jobpilot:jobpilot_dev@localhost:5432/jobpilot';

const AppDataSource = new DataSource({
  type: 'postgres',
  url: databaseUrl,
  entities: [
    User,
    Profile,
    RefreshToken,
    Resume,
    ResumeVersion,
    Company,
    FollowedCompany,
    Job,
    JobSourceLog,
    Application,
    Notification,
  ],
  migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
  synchronize: false,
  ssl: shouldUseDatabaseSsl(databaseUrl, process.env.DB_SSL === 'true')
    ? { rejectUnauthorized: false }
    : false,
  logging: process.env.DB_LOGGING === 'true',
});

export default AppDataSource;
