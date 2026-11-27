import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Form } from '../src/models/Form.js';
import { Response } from '../src/models/Response.js';
import { AnalyticsSession } from '../src/models/AnalyticsSession.js';
import { AnalyticsEvent } from '../src/models/AnalyticsEvent.js';
import { AuditLog } from '../src/models/AuditLog.js';

let app;

beforeAll(async () => {
  await connectDatabase();
  app = createApp();
}, 60000);

afterAll(async () => {
  await disconnectDatabase();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Form.deleteMany({}),
    Response.deleteMany({}),
    AnalyticsSession.deleteMany({}),
    AnalyticsEvent.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
});

describe('FormFlow API Integration, Security & End-to-End Tracking', () => {
  it('enforces ownership across creators, sanitizes XSS, and runs full publish -> track -> submit -> analytics flow', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    // 1. Register Creator A & Creator B
    const regA = await agentA.post('/api/auth/register').send({
      name: 'Creator A',
      email: 'creatora@test.dev',
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);
    const csrfA = regA.body.data.csrfToken;

    const regB = await agentB.post('/api/auth/register').send({
      name: 'Creator B',
      email: 'creatorb@test.dev',
      password: 'Password123!',
    });
    expect(regB.status).toBe(201);

    // 2. Creator A creates form with XSS payload in title/label -> sanitized on server
    const createRes = await agentA
      .post('/api/forms')
      .set('X-CSRF-Token', csrfA)
      .send({
        title: '<script>alert("xss")</script>Workshop Registration',
        description: 'Sign up',
        fields: [
          {
            fieldId: 'full_name',
            type: 'short_text',
            label: '<img src=x onerror=alert(1)>Full Name',
            required: true,
            order: 0,
          },
          {
            fieldId: 'email_field',
            type: 'email',
            label: 'Email',
            required: true,
            order: 1,
          },
        ],
      });

    expect(createRes.status).toBe(201);
    const form = createRes.body.data.form;
    expect(form.title).toBe('Workshop Registration');
    expect(form.fields[0].label).toBe('Full Name');

    // 3. Draft form cannot be retrieved publicly or tracked
    const draftPublic = await request(app).get(`/api/public/forms/${form.slug}`);
    expect(draftPublic.status).toBe(404);

    const draftTrack = await request(app).post('/api/events/track').send({
      eventId: 'evt_draft_12345',
      eventName: 'form_view',
      formId: form._id,
      sessionId: 'sess_draft_123',
    });
    expect(draftTrack.status).toBe(403);

    // 4. Creator B cannot read or fetch analytics for Creator A's form
    const bRead = await agentB.get(`/api/forms/${form._id}`);
    expect(bRead.status).toBe(403);
    const bAnalytics = await agentB.get(`/api/forms/${form._id}/analytics/overview`);
    expect(bAnalytics.status).toBe(403);

    // 5. Creator A publishes form
    const pubRes = await agentA
      .post(`/api/forms/${form._id}/publish`)
      .set('X-CSRF-Token', csrfA);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.form.status).toBe('published');

    // 6. Public form retrieval returns published config without private owner details
    const publicGet = await request(app).get(`/api/public/forms/${form.slug}`);
    expect(publicGet.status).toBe(200);
    expect(publicGet.body.data.form.fields).toHaveLength(2);

    // 7. Reject PII in analytics events & reject unsupported event names
    const piiEvent = await request(app).post('/api/events/track').send({
      eventId: 'evt_pii_123456',
      eventName: 'field_error',
      formId: form._id,
      sessionId: 'sess_123456',
      fieldId: 'email_field',
      fieldType: 'email',
      value: 'secret@user.com',
      metadata: { errorCategory: 'invalid_format' },
    });
    expect(piiEvent.status).toBe(400);

    const badEventName = await request(app).post('/api/events/track').send({
      eventId: 'evt_bad_123456',
      eventName: 'keystroke_dump',
      formId: form._id,
      sessionId: 'sess_123456',
    });
    expect(badEventName.status).toBe(400);

    // 8. Valid tracking + deduplication
    const sessionId = 'sess_live_98765';
    const v1 = await request(app).post('/api/events/track').send({
      eventId: 'evt_view_1',
      eventName: 'form_view',
      formId: form._id,
      sessionId,
    });
    expect(v1.status).toBe(201);

    // Repeated form_view in same session is deduplicated
    const v2 = await request(app).post('/api/events/track').send({
      eventId: 'evt_view_2',
      eventName: 'form_view',
      formId: form._id,
      sessionId,
    });
    expect(v2.status).toBe(200);
    expect(v2.body.data.deduplicated).toBe(true);

    await request(app).post('/api/events/track').send({
      eventId: 'evt_start_1',
      eventName: 'form_start',
      formId: form._id,
      sessionId,
    });

    await request(app).post('/api/events/track').send({
      eventId: 'evt_err_1',
      eventName: 'field_error',
      formId: form._id,
      sessionId,
      fieldId: 'email_field',
      fieldType: 'email',
      metadata: { errorCategory: 'invalid_format' },
    });

    // 9. Public submission validation (422 on invalid email) + idempotent valid submit
    const badSubmit = await request(app)
      .post(`/api/public/forms/${form.slug}/responses`)
      .send({
        submissionId: 'sub_live_1',
        sessionId,
        answers: { full_name: 'Riya', email_field: 'not-an-email' },
      });
    expect(badSubmit.status).toBe(422);

    const goodSubmit = await request(app)
      .post(`/api/public/forms/${form.slug}/responses`)
      .send({
        submissionId: 'sub_live_1',
        sessionId,
        answers: { full_name: 'Riya', email_field: 'riya@example.edu' },
      });
    expect(goodSubmit.status).toBe(201);

    // Duplicate retry with same submissionId is idempotent
    const retrySubmit = await request(app)
      .post(`/api/public/forms/${form.slug}/responses`)
      .send({
        submissionId: 'sub_live_1',
        sessionId,
        answers: { full_name: 'Riya', email_field: 'riya@example.edu' },
      });
    expect(retrySubmit.status).toBe(200);
    expect(retrySubmit.body.data.deduplicated).toBe(true);

    // 10. Creator A inspects analytics overview and field report
    const ovRes = await agentA.get(`/api/forms/${form._id}/analytics/overview`);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.data.metrics.views).toBe(1);
    expect(ovRes.body.data.metrics.starts).toBe(1);
    expect(ovRes.body.data.metrics.submissions).toBe(1);
    expect(ovRes.body.data.metrics.completionRate).toBe(100);

    const fldRes = await agentA.get(`/api/forms/${form._id}/analytics/fields`);
    expect(fldRes.status).toBe(200);
    const emailMetric = fldRes.body.data.fields.find((f) => f.fieldId === 'email_field');
    expect(emailMetric.totalErrors).toBe(1);
    expect(emailMetric.errorSessions).toBe(1);
  });

  it('protects admin routes with backend role middleware and logs admin actions', async () => {
    const creatorAgent = request.agent(app);
    const reg = await creatorAgent.post('/api/auth/register').send({
      name: 'Regular Creator',
      email: 'reg@test.dev',
      password: 'Password123!',
    });
    const creatorId = reg.body.data.user.id;

    // Creator cannot access admin endpoints
    const forbidden = await creatorAgent.get('/api/admin/overview');
    expect(forbidden.status).toBe(403);

    // Create admin user directly in DB and log in
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin User',
      email: 'admin@test.dev',
      passwordHash: adminHash,
      role: 'admin',
      isVerified: true,
    });

    const adminAgent = request.agent(app);
    const loginRes = await adminAgent.post('/api/auth/login').send({
      email: 'admin@test.dev',
      password: 'AdminPass123!',
    });
    expect(loginRes.status).toBe(200);
    const csrfAdmin = loginRes.body.data.csrfToken;

    const overviewRes = await adminAgent.get('/api/admin/overview');
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.platformCounts.totalUsers).toBe(2);

    // Admin suspends creator -> audit log created
    const suspendRes = await adminAgent
      .patch(`/api/admin/users/${creatorId}/suspend`)
      .set('X-CSRF-Token', csrfAdmin);
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.user.isSuspended).toBe(true);

    const logsRes = await adminAgent.get('/api/admin/audit-logs');
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs[0].action).toBe('SUSPEND_USER');

    // Verify ObjectId sanity
    expect(mongoose.Types.ObjectId.isValid(creatorId)).toBe(true);
  });

  it('serves built React index.html on GET / when client/dist exists', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('<div id="root"></div>');
  });
});
