import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

describe('GET /api/salud', () => {
  it('responde 200 con { data: { estado: "ok" } }', async () => {
    const res = await request(app).get('/api/salud');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ data: { estado: 'ok' } });
  });

  it('aplica las cabeceras de seguridad de helmet y no expone x-powered-by', async () => {
    const res = await request(app).get('/api/salud');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
