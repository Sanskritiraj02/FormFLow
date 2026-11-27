import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Form } from '../models/Form.js';
import { Response } from '../models/Response.js';
import { AnalyticsSession } from '../models/AnalyticsSession.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';

export async function seedInitialDemoData() {
  const existingCreator = await User.findOne({ email: 'creator@formflow.dev' });
  if (existingCreator) {
    return { seeded: false, reason: 'already_exists' };
  }

  const creatorHash = await bcrypt.hash('FormFlow123!', 10);
  const adminHash = await bcrypt.hash('AdminFlow123!', 10);

  const creator = await User.create({
    name: 'Aarav Mehta (Event Ops)',
    email: 'creator@formflow.dev',
    passwordHash: creatorHash,
    role: 'creator',
    isVerified: true,
    preferences: {
      timezone: 'Asia/Kolkata',
      inactivityWindowMinutes: 30,
      ga4PropertyId: '',
      ga4MeasurementId: '',
      retentionDays: 365,
    },
  });

  await User.create({
    name: 'Priya Nair (Platform Admin)',
    email: 'admin@formflow.dev',
    passwordHash: adminHash,
    role: 'admin',
    isVerified: true,
  });

  // 1. Primary Domain Form: Workshop Registration (matches Section 18.1 & 21)
  const workshopFields = [
    {
      fieldId: 'full_name',
      type: 'short_text',
      label: 'Full Name',
      required: true,
      placeholder: 'Enter your full name',
      helpText: 'Printed on your workshop certificate.',
      options: [],
      validation: { minLength: 2, maxLength: 80 },
      order: 0,
    },
    {
      fieldId: 'email_field',
      type: 'email',
      label: 'University / Work Email',
      required: true,
      placeholder: 'you@organization.edu',
      helpText: 'Use a valid email address for joining instructions.',
      options: [],
      validation: {},
      order: 1,
    },
    {
      fieldId: 'department',
      type: 'dropdown',
      label: 'Department',
      required: true,
      placeholder: 'Select your department',
      helpText: '',
      options: ['Computer Science', 'Information Technology', 'Electronics', 'Design', 'Product & Management'],
      validation: {},
      order: 2,
    },
    {
      fieldId: 'attendance_pref',
      type: 'radio',
      label: 'Attendance Preference',
      required: true,
      placeholder: '',
      helpText: 'In-person seats are limited to 60 attendees.',
      options: ['In-Person (Main Auditorium)', 'Live Virtual Stream'],
      validation: {},
      order: 3,
    },
    {
      fieldId: 'topics_interest',
      type: 'checkbox',
      label: 'Topics You Want Covered (Optional)',
      required: false,
      placeholder: '',
      helpText: 'Pick up to 3 topics.',
      options: ['Event-Driven Analytics', 'MERN Architecture', 'GA4 Data API', 'Privacy & Consent'],
      validation: { minSelections: 0, maxSelections: 3 },
      order: 4,
    },
  ];

  const workshopForm = await Form.create({
    ownerId: creator._id,
    title: 'Workshop Registration: Cloud & Analytics Bootcamp',
    description:
      'Register for our hands-on engineering workshop covering first-party event tracking, funnel diagnostics, and privacy-first data pipelines.',
    domainTag: 'Events & Workshops',
    slug: 'workshop-registration-2026',
    status: 'published',
    version: 1,
    fields: workshopFields,
    publishedSnapshot: {
      version: 1,
      title: 'Workshop Registration: Cloud & Analytics Bootcamp',
      description:
        'Register for our hands-on engineering workshop covering first-party event tracking, funnel diagnostics, and privacy-first data pipelines.',
      fields: workshopFields,
    },
    settings: {
      thankYouMessage:
        'You are registered! Check your inbox 24 hours before the workshop for your pass.',
      allowMultipleSubmissions: true,
      theme: 'indigo',
      inactivityWindowMinutes: 30,
    },
    publishedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
  });

  // 2. Second Domain Form: Post-Event Feedback (demonstrates all remaining field types: rating, number, date, long_text)
  const feedbackFields = [
    {
      fieldId: 'session_date',
      type: 'date',
      label: 'Session Date Attended',
      required: true,
      placeholder: '',
      helpText: '',
      options: [],
      validation: { minDate: '2026-01-01', maxDate: '2027-12-31' },
      order: 0,
    },
    {
      fieldId: 'overall_rating',
      type: 'rating',
      label: 'Overall Workshop Rating',
      required: true,
      placeholder: '',
      helpText: '1 = Needs major work, 5 = Outstanding',
      options: [],
      validation: { scaleMax: 5, lowLabel: 'Needs Work', highLabel: 'Outstanding' },
      order: 1,
    },
    {
      fieldId: 'nps_score',
      type: 'number',
      label: 'Likelihood to Recommend (0–10)',
      required: true,
      placeholder: '0 to 10',
      helpText: '',
      options: [],
      validation: { min: 0, max: 10 },
      order: 2,
    },
    {
      fieldId: 'feedback_notes',
      type: 'long_text',
      label: 'What could we improve next time?',
      required: false,
      placeholder: 'Share constructive feedback...',
      helpText: 'Optional free-text notes (stored in Responses only, never in Analytics).',
      options: [],
      validation: { maxLength: 1000 },
      order: 3,
    },
  ];

  await Form.create({
    ownerId: creator._id,
    title: 'Post-Workshop Feedback & NPS Survey',
    description: 'Help our organizing team measure workshop quality and speaker clarity.',
    domainTag: 'Feedback & Surveys',
    slug: 'post-workshop-feedback',
    status: 'published',
    version: 1,
    fields: feedbackFields,
    publishedSnapshot: {
      version: 1,
      title: 'Post-Workshop Feedback & NPS Survey',
      description: 'Help our organizing team measure workshop quality and speaker clarity.',
      fields: feedbackFields,
    },
    settings: {
      thankYouMessage: 'Thanks for sharing your feedback!',
      allowMultipleSubmissions: true,
      theme: 'emerald',
      inactivityWindowMinutes: 30,
    },
    publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
  });

  // 3. Draft Form: Speaker Intake
  await Form.create({
    ownerId: creator._id,
    title: 'Spring Symposium Speaker Proposal',
    description: 'Call for speakers for the upcoming campus technology symposium.',
    domainTag: 'Speaker Intake',
    slug: 'spring-symposium-speakers',
    status: 'draft',
    version: 1,
    fields: [
      {
        fieldId: 'speaker_name',
        type: 'short_text',
        label: 'Speaker Name',
        required: true,
        placeholder: 'Dr. / Mx. Full Name',
        options: [],
        validation: { minLength: 2, maxLength: 100 },
        order: 0,
      },
      {
        fieldId: 'speaker_email',
        type: 'email',
        label: 'Contact Email',
        required: true,
        placeholder: 'speaker@domain.com',
        options: [],
        validation: {},
        order: 1,
      },
      {
        fieldId: 'talk_abstract',
        type: 'long_text',
        label: 'Talk Abstract',
        required: true,
        placeholder: 'Summarize your 30-minute session...',
        options: [],
        validation: { minLength: 20, maxLength: 1200 },
        order: 2,
      },
    ],
    settings: {
      thankYouMessage: 'Proposal received! Our committee will review within 5 business days.',
      theme: 'slate',
      inactivityWindowMinutes: 30,
    },
  });

  // Seed clearly-labelled demo sessions (24 sessions across last 6 days) for Workshop Registration
  // so charts, device comparisons, field friction, and Smart Insights showcase immediately.
  const now = new Date();
  const demoSessions = [];
  const demoEvents = [];
  const demoResponses = [];

  const departments = ['Computer Science', 'Information Technology', 'Electronics', 'Design', 'Product & Management'];
  const prefs = ['In-Person (Main Auditorium)', 'Live Virtual Stream'];

  for (let i = 1; i <= 24; i++) {
    const daysAgo = Math.floor((24 - i) / 4); // spreads across 6 days
    const sessionStart = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000 - (i * 45 + 120) * 60 * 1000);
    const sessionId = `seed_demo_ws_${i}`;
    const device = i % 2 === 0 ? 'mobile' : i % 5 === 0 ? 'tablet' : 'desktop';
    const source = i % 3 === 0 ? 'search' : i % 4 === 0 ? 'social' : i % 7 === 0 ? 'referral' : 'direct';

    const started = i <= 20; // 20 starts out of 24 views
    // Make mobile have higher abandonment and email have frequent errors so insights fire transparently
    const submitted = started && (device === 'mobile' ? i <= 8 : i <= 14);
    const hasEmailError = started && (i === 4 || i === 6 || i === 12 || i === 16 || i === 18);
    const reachedTopics = started && (submitted || i === 15 || i === 17 || i === 19 || i === 20);

    const firstInteractionAt = started ? new Date(sessionStart.getTime() + 4000) : null;
    const submittedAt = submitted ? new Date(sessionStart.getTime() + (55 + i * 4) * 1000) : null;
    const lastActivityAt =
      submittedAt ||
      (reachedTopics
        ? new Date(sessionStart.getTime() + 34000)
        : started
          ? new Date(sessionStart.getTime() + 18000)
          : sessionStart);

    demoSessions.push({
      sessionId,
      formId: workshopForm._id,
      startedAt: sessionStart,
      firstInteractionAt,
      lastActivityAt,
      submittedAt,
      deviceCategory: device,
      sourceCategory: source,
      consentState: 'accepted',
      eventCount: submitted ? 9 : started ? 5 : 1,
      isDemo: true,
    });

    demoEvents.push({
      eventId: `seed_evt_ws_${i}_view`,
      formId: workshopForm._id,
      sessionId,
      eventName: 'form_view',
      eventTime: sessionStart,
      metadata: { deviceCategory: device, pagePath: '/forms/workshop-registration-2026' },
      schemaVersion: 1,
      isDemo: true,
    });

    if (started) {
      demoEvents.push({
        eventId: `seed_evt_ws_${i}_start`,
        formId: workshopForm._id,
        sessionId,
        eventName: 'form_start',
        eventTime: firstInteractionAt,
        metadata: { deviceCategory: device },
        schemaVersion: 1,
        isDemo: true,
      });

      demoEvents.push(
        {
          eventId: `seed_evt_ws_${i}_f1_focus`,
          formId: workshopForm._id,
          sessionId,
          eventName: 'field_focus',
          fieldId: 'full_name',
          fieldType: 'short_text',
          eventTime: firstInteractionAt,
          metadata: { deviceCategory: device },
          schemaVersion: 1,
          isDemo: true,
        },
        {
          eventId: `seed_evt_ws_${i}_f1_comp`,
          formId: workshopForm._id,
          sessionId,
          eventName: 'field_complete',
          fieldId: 'full_name',
          fieldType: 'short_text',
          eventTime: new Date(firstInteractionAt.getTime() + 7000),
          metadata: { deviceCategory: device },
          schemaVersion: 1,
          isDemo: true,
        }
      );

      demoEvents.push({
        eventId: `seed_evt_ws_${i}_f2_focus`,
        formId: workshopForm._id,
        sessionId,
        eventName: 'field_focus',
        fieldId: 'email_field',
        fieldType: 'email',
        eventTime: new Date(firstInteractionAt.getTime() + 9000),
        metadata: { deviceCategory: device },
        schemaVersion: 1,
        isDemo: true,
      });

      if (hasEmailError) {
        demoEvents.push({
          eventId: `seed_evt_ws_${i}_f2_err`,
          formId: workshopForm._id,
          sessionId,
          eventName: 'field_error',
          fieldId: 'email_field',
          fieldType: 'email',
          eventTime: new Date(firstInteractionAt.getTime() + 14000),
          metadata: { errorCategory: 'invalid_format', deviceCategory: device },
          schemaVersion: 1,
          isDemo: true,
        });
      }

      if (submitted || i <= 15) {
        demoEvents.push({
          eventId: `seed_evt_ws_${i}_f2_comp`,
          formId: workshopForm._id,
          sessionId,
          eventName: 'field_complete',
          fieldId: 'email_field',
          fieldType: 'email',
          eventTime: new Date(firstInteractionAt.getTime() + 18000),
          metadata: { deviceCategory: device },
          schemaVersion: 1,
          isDemo: true,
        });

        demoEvents.push({
          eventId: `seed_evt_ws_${i}_f3_focus`,
          formId: workshopForm._id,
          sessionId,
          eventName: 'field_focus',
          fieldId: 'department',
          fieldType: 'dropdown',
          eventTime: new Date(firstInteractionAt.getTime() + 20000),
          metadata: { deviceCategory: device },
          schemaVersion: 1,
          isDemo: true,
        });

        if (submitted) {
          demoEvents.push({
            eventId: `seed_evt_ws_${i}_f3_comp`,
            formId: workshopForm._id,
            sessionId,
            eventName: 'field_complete',
            fieldId: 'department',
            fieldType: 'dropdown',
            eventTime: new Date(firstInteractionAt.getTime() + 25000),
            metadata: { deviceCategory: device },
            schemaVersion: 1,
            isDemo: true,
          });
          demoEvents.push(
            {
              eventId: `seed_evt_ws_${i}_f4_focus`,
              formId: workshopForm._id,
              sessionId,
              eventName: 'field_focus',
              fieldId: 'attendance_pref',
              fieldType: 'radio',
              eventTime: new Date(firstInteractionAt.getTime() + 27000),
              metadata: { deviceCategory: device },
              schemaVersion: 1,
              isDemo: true,
            },
            {
              eventId: `seed_evt_ws_${i}_f4_comp`,
              formId: workshopForm._id,
              sessionId,
              eventName: 'field_complete',
              fieldId: 'attendance_pref',
              fieldType: 'radio',
              eventTime: new Date(firstInteractionAt.getTime() + 31000),
              metadata: { deviceCategory: device },
              schemaVersion: 1,
              isDemo: true,
            }
          );
        }
      }

      if (reachedTopics) {
        demoEvents.push({
          eventId: `seed_evt_ws_${i}_f5_focus`,
          formId: workshopForm._id,
          sessionId,
          eventName: 'field_focus',
          fieldId: 'topics_interest',
          fieldType: 'checkbox',
          eventTime: new Date(firstInteractionAt.getTime() + 33000),
          metadata: { deviceCategory: device },
          schemaVersion: 1,
          isDemo: true,
        });
        if (submitted) {
          demoEvents.push({
            eventId: `seed_evt_ws_${i}_f5_comp`,
            formId: workshopForm._id,
            sessionId,
            eventName: 'field_complete',
            fieldId: 'topics_interest',
            fieldType: 'checkbox',
            eventTime: new Date(firstInteractionAt.getTime() + 39000),
            metadata: { deviceCategory: device },
            schemaVersion: 1,
            isDemo: true,
          });
        }
      }
    }

    if (submitted) {
      const submissionId = `seed_sub_ws_${i}`;
      demoEvents.push({
        eventId: `seed_evt_ws_${i}_submit`,
        formId: workshopForm._id,
        sessionId,
        eventName: 'form_submit',
        eventTime: submittedAt,
        metadata: { submissionId, deviceCategory: device },
        schemaVersion: 1,
        isDemo: true,
      });

      demoResponses.push({
        formId: workshopForm._id,
        formVersion: 1,
        submissionId,
        answers: [
          { fieldId: 'full_name', labelSnapshot: 'Full Name', fieldType: 'short_text', value: `Attendee ${i}` },
          { fieldId: 'email_field', labelSnapshot: 'University / Work Email', fieldType: 'email', value: `attendee${i}@campus.edu` },
          { fieldId: 'department', labelSnapshot: 'Department', fieldType: 'dropdown', value: departments[i % departments.length] },
          { fieldId: 'attendance_pref', labelSnapshot: 'Attendance Preference', fieldType: 'radio', value: prefs[i % prefs.length] },
          { fieldId: 'topics_interest', labelSnapshot: 'Topics You Want Covered (Optional)', fieldType: 'checkbox', value: ['Event-Driven Analytics', 'MERN Architecture'] },
        ],
        submittedAt,
        status: 'valid',
        isDemo: true,
      });
    }
  }

  await Promise.all([
    AnalyticsSession.insertMany(demoSessions),
    AnalyticsEvent.insertMany(demoEvents),
    Response.insertMany(demoResponses),
  ]);

  return { seeded: true };
}
