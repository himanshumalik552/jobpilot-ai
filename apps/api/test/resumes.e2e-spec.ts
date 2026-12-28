import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';

const shouldRunDbE2e = Boolean(process.env.DATABASE_URL && process.env.RUN_E2E_DB === 'true');

(shouldRunDbE2e ? describe : describe.skip)('Resumes (e2e)', () => {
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

    const email = `resumes-e2e-${Date.now()}@example.com`;
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ fullName: 'Resume Tester', email, password: 'TestPassword!123' })
      .expect(201);
    accessToken = reg.body.accessToken as string;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('GET /api/resumes requires auth and returns empty array for new user', async () => {
    await request(app.getHttpServer()).get('/api/resumes').expect(401);
    const res = await request(app.getHttpServer())
      .get('/api/resumes')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('POST /api/resumes/upload rejects unsupported file extensions', async () => {
    await request(app.getHttpServer())
      .post('/api/resumes/upload')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', Buffer.from('not a pdf'), 'notes.txt')
      .expect(400);
  });
});
