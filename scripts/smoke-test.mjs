import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

const backend = process.env.BACKEND_URL ?? 'http://127.0.0.1:3000';
const frontend = process.env.FRONTEND_URL ?? 'http://127.0.0.1:3001';

async function ready(url) {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      await response.body?.cancel();
      if (response.ok) return;
    } catch {
      // The server may still be starting.
    }
    await wait(1000);
  }
  throw new Error(`Server not ready at ${url}`);
}

async function request(path, status, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${frontend}/api/v1${path}`, {
    method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, status, `${method} ${path}`);
  return response.json();
}

await ready(`${backend}/api/v1/health`);
await ready(`${frontend}/login`);
await request('/health', 200);
await request('/auth/me', 401);

const credentials = { email: `smoke-${randomUUID()}@example.com`, password: randomUUID() };
const registration = await request('/auth/register', 201, {
  method: 'POST',
  body: { fullName: 'Smoke Test', ...credentials },
});
assert.equal(registration.user.role, 'Student');

const login = await request('/auth/login', 200, { method: 'POST', body: credentials });
assert.ok(login.access_token);
const account = await request('/auth/me', 200, { token: login.access_token });
assert.equal(account.email, credentials.email);
assert.equal(account.role, 'Student');
await request('/admin/users', 403, { token: login.access_token });
console.log('Frontend, API proxy, registration, login, JWT and student permissions passed.');
