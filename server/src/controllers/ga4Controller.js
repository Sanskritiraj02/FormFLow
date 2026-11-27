import { sendSuccess } from '../utils/apiResponse.js';
import { fetchGa4Report } from '../services/google-analytics/ga4Service.js';

export async function getGa4Report(req, res, next) {
  try {
    const report = await fetchGa4Report({
      user: req.user,
      from: req.query.from || '30daysAgo',
      to: req.query.to || 'today',
      formId: req.query.formId || null,
    });

    return sendSuccess(res, report, 'GA4 report status loaded.');
  } catch (err) {
    next(err);
  }
}
