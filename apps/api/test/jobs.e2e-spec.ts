import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';

const shouldRunDbE2e = Boolean(process.env.DATABASE_URL && process.env.RUN_E2E_DB === 'true');

(shouldRunDbE2e ? describe : describe.skip)('Jobs (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    const email = `jobs-e2e-${Date.now()}@example.com`;
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ fullName: 'Jobs Tester', email, password: 'TestPassword!123' })
      .expect(201);
    accessToken = reg.body.accessToken as string;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('GET /api/jobs defaults to 24h window and returns external Copy Pack links', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/jobs')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(res.body.postedWithinDays).toBe(1);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.externalLinks.some((l: { platform: string }) => l.platform === 'LinkedIn')).toBe(
      true,
    );
  });

  it('GET /api/jobs/sources/status lists legal sources', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/jobs/sources/status')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(res.body.sources.length).toBeGreaterThanOrEqual(8);
  });
});
