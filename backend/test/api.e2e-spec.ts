import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/setup.js';

// Real HTTP requests against the whole app, like curl or the Vue app would send.
// Data is in memory, so every test starts from the seed data.
describe('Internship Tracker API (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const as = (id: number) => ({ 'X-User-Id': String(id) }); // 1 advisor, 2 and 3 students, 4 other advisor, 5 student

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
  });
  afterEach(() => app.close());

  const body = { company: 'Test Co', position: 'Intern', appliedAt: '2026-01-05' };

  describe('errors and validation', () => {
    it('401 without a user header, in the standard error JSON', async () => {
      const res = await http.get('/applications').expect(401);
      expect(res.body).toMatchObject({ statusCode: 401, error: 'Unauthorized', path: '/applications' });
      expect(res.body.message).toEqual(expect.any(String));
    });

    it('400 with a message array and field errors on an invalid body', async () => {
      const res = await http.post('/applications').set(as(2)).send({ company: 'X', appliedAt: 'yesterday', extra: 1 }).expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
      expect(res.body.message).toEqual(expect.arrayContaining(['Company must be 2-100 characters']));
      expect(res.body.fieldErrors).toMatchObject({
        company: 'Company must be 2-100 characters',
        position: 'Position must be 2-100 characters',
        appliedAt: 'Date applied must be a date like 2026-12-05',
      });
    });

    it('400 for a future date, a bad query and a bad id', async () => {
      const res = await http.post('/applications').set(as(2)).send({ ...body, appliedAt: '2999-01-01' }).expect(400);
      expect(res.body.message).toBe('Date applied cannot be in the future');
      await http.get('/applications?pageSize=500').set(as(2)).expect(400);
      await http.get('/applications/abc').set(as(2)).expect(400);
    });
  });

  describe('users', () => {
    it('POST /users registers a student, hashes the password and never returns it', async () => {
      const res = await http.post('/users').send({ fullName: 'New Student', email: 'New@ITC.edu.kh', password: 'longenough1' }).expect(201);
      expect(res.body).toMatchObject({ email: 'new@itc.edu.kh', role: 'STUDENT', advisorId: 1 });
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('409 on a taken email, 400 on a short password or a role field', async () => {
      await http.post('/users').send({ fullName: 'Dup', email: 'dara@itc.edu.kh', password: 'longenough1' }).expect(409);
      const bad = await http.post('/users').send({ fullName: 'A', email: 'nope', password: 'short', role: 'ADVISOR' }).expect(400);
      expect(bad.body.fieldErrors).toMatchObject({ email: expect.any(String), password: 'Password must be at least 8 characters' });
    });

    it('read, update and delete follow ownership', async () => {
      expect((await http.get('/users').set(as(1)).expect(200)).body.map((u: { id: number }) => u.id)).toEqual([2, 3]); // by name
      expect((await http.get('/users').set(as(2)).expect(200)).body).toHaveLength(1);
      await http.get('/users/3').set(as(2)).expect(404); // another student
      await http.get('/users/3').set(as(1)).expect(200); // own advisor
      await http.get('/users/3').set(as(4)).expect(404);
      const patched = await http.patch('/users/2').set(as(2)).send({ fullName: 'Renamed' }).expect(200);
      expect(patched.body.fullName).toBe('Renamed');
      await http.patch('/users/3').set(as(1)).send({ fullName: 'x y' }).expect(403); // visible but not yours
      await http.delete('/users/2').set(as(2)).expect(204);
      await http.get('/users/2').set(as(2)).expect(401); // account is gone
      await http.get('/applications/1').set(as(1)).expect(404); // its applications went with it
    });
  });

  describe('applications', () => {
    it('CRUD: create, read, update, delete', async () => {
      const created = await http.post('/applications').set(as(2)).send(body).expect(201);
      const id = created.body.id;
      expect(created.body).toMatchObject({ status: 'APPLIED', studentName: 'PUM Brusmuny', appliedAt: '2026-01-05' });
      await http.get(`/applications/${id}`).set(as(2)).expect(200);
      const patched = await http.patch(`/applications/${id}`).set(as(2)).send({ status: 'INTERVIEW', notes: 'Call on Monday' }).expect(200);
      expect(patched.body).toMatchObject({ status: 'INTERVIEW', notes: 'Call on Monday' });
      await http.delete(`/applications/${id}`).set(as(2)).expect(204);
      await http.get(`/applications/${id}`).set(as(2)).expect(404);
    });

    it('business rules: max 5 active, forward-only status', async () => {
      for (let i = 0; i < 3; i++) await http.post('/applications').set(as(2)).send(body).expect(201); // seed has 2 active
      const sixth = await http.post('/applications').set(as(2)).send(body).expect(400);
      expect(sixth.body.message).toBe('You already have 5 active applications');
      const skip = await http.patch('/applications/4').set(as(3)).send({ status: 'OFFER' }).expect(400);
      expect(skip.body.message).toBe('Status can only move forward');
      await http.patch('/applications/3').set(as(2)).send({ notes: 'x' }).expect(403); // rejected = locked
    });

    it('ownership: others get 404, advisor cannot write', async () => {
      await http.get('/applications/4').set(as(2)).expect(404);
      await http.patch('/applications/4').set(as(2)).send({ notes: 'hack' }).expect(404);
      await http.post('/applications').set(as(1)).send(body).expect(403);
      await http.get('/applications/1').set(as(1)).expect(200);
      await http.get('/applications/1').set(as(4)).expect(404);
    });

    it('list: search, filters, pagination, stats, frontend-friendly empty filters', async () => {
      const mine = await http.get('/applications?search=&status=&studentId=&page=99').set(as(2)).expect(200);
      expect(mine.body).toMatchObject({ page: 1, total: 3, stats: { total: 3, offer: 1, rejected: 1 } });
      expect(mine.body.assignedStudents).toBeUndefined();
      expect((await http.get('/applications?search=WING').set(as(2))).body.items[0].company).toBe('Wing Bank');
      expect((await http.get('/applications?pageSize=1&page=2').set(as(2))).body.items).toHaveLength(1);
      const adv = await http.get('/applications').set(as(1)).expect(200);
      expect(adv.body.stats.total).toBe(4);
      expect(adv.body.items.find((a: { id: number }) => a.id === 1).commentsCount).toBe(2);
      expect(adv.body.assignedStudents[0]).toMatchObject({ id: 2, hasPendingOffer: true, highestStatus: 'OFFER' });
      expect((await http.get('/applications?pendingApproval=true').set(as(1))).body.items.map((a: { id: number }) => a.id)).toEqual([2]);
    });

    it('offer flow: approve then accept', async () => {
      await http.post('/applications/2/accept').set(as(2)).expect(403);
      await http.post('/applications/2/approve').set(as(2)).expect(403);
      await http.post('/applications/2/approve').set(as(4)).expect(404);
      const approved = await http.post('/applications/2/approve').set(as(1)).expect(200);
      expect(approved.body).toMatchObject({ approvedById: 1, approvedByName: 'Mr. CHUN Thavorac' });
      await http.post('/applications/2/approve').set(as(1)).expect(409);
      await http.patch('/applications/2').set(as(2)).send({ notes: 'x' }).expect(403); // approved offer is locked
      expect((await http.post('/applications/2/accept').set(as(2)).expect(200)).body.status).toBe('ACCEPTED');
      await http.delete('/applications/2').set(as(2)).expect(403);
    });

    it('detail embeds comments; deleting the application removes them', async () => {
      const detail = await http.get('/applications/1').set(as(2)).expect(200);
      expect(detail.body.comments.map((c: { authorRole: string }) => c.authorRole)).toEqual(['ADVISOR', 'STUDENT']);
      await http.delete('/applications/1').set(as(2)).expect(204);
      await http.get('/applications/1/comments').set(as(1)).expect(404);
    });
  });

  describe('comments', () => {
    it('create and list', async () => {
      await http.post('/applications/1/comments').set(as(2)).send({ body: 'Interview on Friday' }).expect(201);
      const list = await http.get('/applications/1/comments').set(as(1)).expect(200);
      expect(list.body).toHaveLength(3);
      expect(list.body[2]).toMatchObject({ authorName: 'PUM Brusmuny', authorRole: 'STUDENT' });
    });

    it('404 for outsiders, 400 for an empty body', async () => {
      await http.post('/applications/1/comments').set(as(3)).send({ body: 'hi' }).expect(404);
      const bad = await http.post('/applications/1/comments').set(as(2)).send({ body: '   ' }).expect(400);
      expect(bad.body.fieldErrors.body).toBe('Comment must be 1-500 characters');
    });

    it('only the author can edit or delete', async () => {
      await http.patch('/applications/1/comments/1').set(as(2)).send({ body: 'hack' }).expect(403); // advisor wrote #1
      const edited = await http.patch('/applications/1/comments/1').set(as(1)).send({ body: 'Updated advice' }).expect(200);
      expect(edited.body.body).toBe('Updated advice');
      await http.delete('/applications/1/comments/1').set(as(2)).expect(403);
      await http.delete('/applications/1/comments/1').set(as(1)).expect(204);
      await http.patch('/applications/1/comments/99').set(as(1)).send({ body: 'x' }).expect(404);
    });
  });
});
