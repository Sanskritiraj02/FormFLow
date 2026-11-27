import crypto from 'crypto';
import { Form } from '../models/Form.js';
import { Response } from '../models/Response.js';
import { AnalyticsSession } from '../models/AnalyticsSession.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { slugify } from '../utils/sanitize.js';
import {
  createFormSchema,
  sanitizeFormPayload,
  updateFormSchema,
} from '../validators/formValidator.js';

async function ensureUniqueSlug(desiredSlug, excludeId = null) {
  let candidate = slugify(desiredSlug);
  let suffix = 0;
  while (true) {
    const slugToCheck = suffix === 0 ? candidate : `${candidate}-${suffix}`;
    const existing = await Form.findOne({ slug: slugToCheck }).select('_id').lean();
    if (!existing || (excludeId && existing._id.toString() === excludeId.toString())) {
      return slugToCheck;
    }
    suffix = suffix === 0 ? 1 : suffix + 1;
    if (suffix > 20) {
      return `${candidate}-${crypto.randomBytes(3).toString('hex')}`;
    }
  }
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = Array.isArray(value) ? value.join('; ') : String(value);
  // Protect against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function listForms(req, res, next) {
  try {
    const forms = await Form.find({
      ownerId: req.user._id,
      status: { $ne: 'archived' },
    })
      .sort({ updatedAt: -1 })
      .lean();

    const formIds = forms.map((f) => f._id);

    const [sessionCounts, responseCounts] = await Promise.all([
      AnalyticsSession.aggregate([
        { $match: { formId: { $in: formIds } } },
        {
          $group: {
            _id: '$formId',
            views: { $sum: 1 },
            starts: { $sum: { $cond: [{ $ne: ['$firstInteractionAt', null] }, 1, 0] } },
          },
        },
      ]),
      Response.aggregate([
        { $match: { formId: { $in: formIds }, status: 'valid' } },
        {
          $group: {
            _id: '$formId',
            submissions: { $sum: 1 },
          },
        },
      ]),
    ]);

    const sessionMap = new Map(sessionCounts.map((s) => [s._id.toString(), s]));
    const responseMap = new Map(responseCounts.map((r) => [r._id.toString(), r]));

    const enriched = forms.map((form) => {
      const idStr = form._id.toString();
      const s = sessionMap.get(idStr) || { views: 0, starts: 0 };
      const r = responseMap.get(idStr) || { submissions: 0 };
      return {
        ...form,
        id: idStr,
        metricsSummary: {
          views: s.views,
          starts: s.starts,
          submissions: r.submissions,
          completionRate: s.starts > 0 ? Number(((r.submissions / s.starts) * 100).toFixed(1)) : null,
        },
      };
    });

    return sendSuccess(res, { forms: enriched }, 'Forms loaded.');
  } catch (err) {
    next(err);
  }
}

export async function createForm(req, res, next) {
  try {
    const parsed = createFormSchema.parse(req.body);
    const clean = sanitizeFormPayload(parsed);

    if (clean.slug) {
      const conflict = await Form.findOne({ slug: clean.slug }).lean();
      if (conflict) {
        throw new AppError(409, 'DUPLICATE_SLUG', `The slug "${clean.slug}" is already taken.`);
      }
    }

    const slug = clean.slug || (await ensureUniqueSlug(clean.title));

    const form = await Form.create({
      ownerId: req.user._id,
      title: clean.title,
      description: clean.description || '',
      domainTag: clean.domainTag || 'General',
      slug,
      status: 'draft',
      version: 1,
      fields: clean.fields || [],
      settings: {
        thankYouMessage:
          clean.settings?.thankYouMessage ||
          'Thank you! Your response has been recorded.',
        allowMultipleSubmissions: clean.settings?.allowMultipleSubmissions ?? true,
        closeAt: clean.settings?.closeAt ? new Date(clean.settings.closeAt) : null,
        theme: clean.settings?.theme || 'indigo',
        inactivityWindowMinutes:
          clean.settings?.inactivityWindowMinutes ||
          req.user.preferences?.inactivityWindowMinutes ||
          30,
      },
    });

    return sendSuccess(res, { form }, 'Form draft created.', 201);
  } catch (err) {
    next(err);
  }
}

export async function getForm(req, res) {
  return sendSuccess(res, { form: req.form }, 'Form loaded.');
}

export async function updateForm(req, res, next) {
  try {
    const parsed = updateFormSchema.parse(req.body);
    const clean = sanitizeFormPayload(parsed);

    if (clean.slug && clean.slug !== req.form.slug) {
      const conflict = await Form.findOne({
        slug: clean.slug,
        _id: { $ne: req.form._id },
      }).lean();
      if (conflict) {
        throw new AppError(409, 'DUPLICATE_SLUG', `The slug "${clean.slug}" is already taken.`);
      }
      req.form.slug = clean.slug;
    }

    if (clean.title !== undefined) req.form.title = clean.title;
    if (clean.description !== undefined) req.form.description = clean.description;
    if (clean.domainTag !== undefined) req.form.domainTag = clean.domainTag;
    if (clean.fields !== undefined) req.form.fields = clean.fields;

    if (clean.settings) {
      req.form.settings = {
        ...req.form.settings.toObject(),
        ...clean.settings,
        closeAt:
          clean.settings.closeAt === undefined
            ? req.form.settings.closeAt
            : clean.settings.closeAt
              ? new Date(clean.settings.closeAt)
              : null,
      };
    }

    await req.form.save();
    return sendSuccess(res, { form: req.form }, 'Form updated.');
  } catch (err) {
    next(err);
  }
}

export async function deleteForm(req, res, next) {
  try {
    if (req.query.permanent === 'true') {
      await Form.deleteOne({ _id: req.form._id });
      return sendSuccess(res, { deleted: true }, 'Form permanently deleted.');
    }
    req.form.status = 'archived';
    await req.form.save();
    return sendSuccess(res, { form: req.form }, 'Form archived.');
  } catch (err) {
    next(err);
  }
}

export async function publishForm(req, res, next) {
  try {
    if (!req.form.fields || req.form.fields.length === 0) {
      throw new AppError(400, 'EMPTY_FORM', 'Add at least one field before publishing.');
    }

    const nextVersion = req.form.publishedAt ? req.form.version + 1 : req.form.version;
    req.form.version = nextVersion;
    req.form.status = 'published';
    req.form.publishedAt = req.form.publishedAt || new Date();
    req.form.publishedSnapshot = {
      version: nextVersion,
      title: req.form.title,
      description: req.form.description,
      fields: req.form.fields.map((f) => f.toObject()),
    };

    await req.form.save();
    return sendSuccess(res, { form: req.form }, 'Form published successfully.');
  } catch (err) {
    next(err);
  }
}

export async function pauseForm(req, res, next) {
  try {
    if (req.form.status !== 'published') {
      throw new AppError(409, 'INVALID_STATE', 'Only published forms can be paused.');
    }
    req.form.status = 'paused';
    await req.form.save();
    return sendSuccess(res, { form: req.form }, 'Form paused.');
  } catch (err) {
    next(err);
  }
}

export async function listResponses(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const filter = { formId: req.form._id };

    if (req.query.from || req.query.to) {
      filter.submittedAt = {};
      if (req.query.from) filter.submittedAt.$gte = new Date(req.query.from);
      if (req.query.to) {
        const end = new Date(req.query.to);
        if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) end.setUTCHours(23, 59, 59, 999);
        filter.submittedAt.$lte = end;
      }
    }

    const [responses, total] = await Promise.all([
      Response.find(filter)
        .sort({ submittedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Response.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      {
        responses,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
      'Responses loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function exportResponsesCsv(req, res, next) {
  try {
    const filter = { formId: req.form._id };
    if (req.query.from || req.query.to) {
      filter.submittedAt = {};
      if (req.query.from) filter.submittedAt.$gte = new Date(req.query.from);
      if (req.query.to) {
        const end = new Date(req.query.to);
        if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) end.setUTCHours(23, 59, 59, 999);
        filter.submittedAt.$lte = end;
      }
    }

    const responses = await Response.find(filter).sort({ submittedAt: -1 }).limit(5000).lean();
    const fields = req.form.fields || [];

    const headers = [
      'Submission ID',
      'Submitted At (UTC)',
      'Form Version',
      'Status',
      'Data Tag',
      ...fields.map((f) => f.label),
    ];

    const rows = [headers.map(escapeCsvCell).join(',')];

    for (const r of responses) {
      const answerMap = new Map(r.answers.map((a) => [a.fieldId, a.value]));
      const row = [
        r.submissionId,
        new Date(r.submittedAt).toISOString(),
        r.formVersion,
        r.status,
        r.isDemo ? 'demo' : 'live',
        ...fields.map((f) => answerMap.get(f.fieldId) ?? ''),
      ];
      rows.push(row.map(escapeCsvCell).join(','));
    }

    const csvContent = rows.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${req.form.slug}-responses.csv"`
    );
    return res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
}
