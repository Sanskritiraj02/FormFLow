import { sendSuccess } from '../utils/apiResponse.js';
import { ingestAnalyticsEvent } from '../services/tracking/eventIngestionService.js';

export async function trackEvent(req, res, next) {
  try {
    const result = await ingestAnalyticsEvent(req.body, {
      userAgent: req.headers['user-agent'],
      referer: req.headers.referer,
    });

    return sendSuccess(
      res,
      result,
      result.deduplicated ? 'Event deduplicated.' : 'Event tracked.',
      result.deduplicated ? 200 : 201
    );
  } catch (err) {
    next(err);
  }
}
