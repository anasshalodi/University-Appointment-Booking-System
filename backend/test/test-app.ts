import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import request, { Test as Call } from 'supertest';

export const accounts = {
  admin: { email: 'admin@uabs.local', password: 'Admin@12345' },
  staff: { email: 'staff.test@example.com', password: 'Staff@12345' },
  student: { email: 'student.test@example.com', password: 'Student@12345' },
};

const TEST_DATABASE = 'uabs_test';

/** Replaces uabs_test with an empty database. No other database is touched. */
async function recreateDatabase() {
  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USERNAME ?? 'uabs_user',
    password: process.env.DB_PASSWORD ?? 'uabs_dev_password',
    database: 'postgres',
  });
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${TEST_DATABASE}`);
  await client.end();
}

/** Starts the real application on an empty PostgreSQL database built by the migrations. */
export async function startApp(): Promise<INestApplication> {
  await recreateDatabase();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DB_NAME: TEST_DATABASE,
    DB_PASSWORD: process.env.DB_PASSWORD ?? 'uabs_dev_password',
    DB_USE_MIGRATIONS: 'true',
    JWT_SECRET: 'integration-test-secret',
  });
  delete process.env.DATABASE_URL;
  // Imported here so the settings above are in place first.
  const { AppModule } = await import('../src/app.module');
  const { setupApp } = await import('../src/app.setup');
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication({ logger: ['error'] });
  setupApp(app);
  await app.init();
  return app;
}

/** Sends requests as one user. Pass no token to send them signed out. */
export function apiFor(app: INestApplication, token?: string) {
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete') => (path: string, body?: object): Call => {
    const call = request(app.getHttpServer())[method](`/api/v1${path}`);
    if (token) call.set('Authorization', `Bearer ${token}`);
    return body ? call.send(body) : call;
  };
  return { get: send('get'), post: send('post'), put: send('put'), patch: send('patch'), delete: send('delete') };
}

export async function signIn(app: INestApplication, account: { email: string; password: string }) {
  const response = await apiFor(app).post('/auth/login', account).expect(200);
  return apiFor(app, response.body.access_token);
}
