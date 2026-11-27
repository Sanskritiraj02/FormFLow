export const DEFAULT_INSIGHT_THRESHOLDS = {
  minSampleSize: 10,
  lowCompletionRatePercent: 40,
  highFieldErrorRatePercent: 15,
  mobileAbandonmentGapPoints: 15,
  highMedianCompletionSeconds: 180,
  optionalFieldExitRatePercent: 25,
};

/**
 * Transparent rule-based Smart Insights Engine (Section 13).
 * Avoids black-box ML claims and enforces minimum sample size thresholds before percentage rules fire.
 */
export function generateFormInsights({
  formId,
  overview,
  fieldMetrics,
  deviceBreakdown,
  thresholds = {},
  now = new Date(),
}) {
  const cfg = { ...DEFAULT_INSIGHT_THRESHOLDS, ...thresholds };
  const insights = [];
  const generatedAt = now.toISOString();

  // Rule 1: Low overall completion rate
  if (
    overview.starts >= cfg.minSampleSize &&
    overview.completionRate !== null &&
    overview.completionRate < cfg.lowCompletionRatePercent
  ) {
    insights.push({
      type: 'LOW_COMPLETION_RATE',
      formId: String(formId),
      fieldId: null,
      severity: 'high',
      title: 'Completion rate is low in this period',
      rule: `Completion rate < ${cfg.lowCompletionRatePercent}% with starts >= ${cfg.minSampleSize}`,
      evidence: {
        starts: overview.starts,
        submissions: overview.submittedSessions,
        completionRate: overview.completionRate,
        threshold: cfg.lowCompletionRatePercent,
      },
      recommendation: 'Review overall form length, clarify instructions, and check whether too many fields are marked required.',
      generatedAt,
    });
  }

  // Rule 2: High field validation error rate
  for (const field of fieldMetrics) {
    if (
      field.reachedSessions >= cfg.minSampleSize &&
      field.fieldErrorRate !== null &&
      field.fieldErrorRate > cfg.highFieldErrorRatePercent
    ) {
      insights.push({
        type: 'HIGH_FIELD_ERROR_RATE',
        formId: String(formId),
        fieldId: field.fieldId,
        severity: field.fieldErrorRate > 30 ? 'high' : 'medium',
        title: `${field.label} has frequent validation errors`,
        rule: `Field error rate > ${cfg.highFieldErrorRatePercent}% with reached sessions >= ${cfg.minSampleSize}`,
        evidence: {
          reachedSessions: field.reachedSessions,
          errorSessions: field.errorSessions,
          errorRate: field.fieldErrorRate,
          topErrorCategories: field.errorCategories,
          threshold: cfg.highFieldErrorRatePercent,
        },
        recommendation: `Clarify the expected format and placeholder/helper text for "${field.label}", and ensure error messages explain how to fix the input.`,
        generatedAt,
      });
    }
  }

  // Rule 3: Mobile abandonment significantly higher than desktop
  const mobile = deviceBreakdown.find((d) => d.deviceCategory === 'mobile');
  const desktop = deviceBreakdown.find((d) => d.deviceCategory === 'desktop');
  if (
    mobile &&
    desktop &&
    mobile.starts >= cfg.minSampleSize &&
    desktop.starts >= cfg.minSampleSize &&
    mobile.abandonmentRate !== null &&
    desktop.abandonmentRate !== null &&
    mobile.abandonmentRate - desktop.abandonmentRate > cfg.mobileAbandonmentGapPoints
  ) {
    insights.push({
      type: 'MOBILE_HIGH_ABANDONMENT',
      formId: String(formId),
      fieldId: null,
      severity: 'medium',
      title: 'Mobile sessions show higher estimated abandonment than desktop',
      rule: `Mobile abandonment > desktop by > ${cfg.mobileAbandonmentGapPoints} percentage points (each group >= ${cfg.minSampleSize})`,
      evidence: {
        mobileStarts: mobile.starts,
        mobileAbandonmentRate: mobile.abandonmentRate,
        desktopStarts: desktop.starts,
        desktopAbandonmentRate: desktop.abandonmentRate,
        gapPercentagePoints: Number((mobile.abandonmentRate - desktop.abandonmentRate).toFixed(2)),
      },
      recommendation: 'Test the public form on common mobile screen sizes, check input keyboard types, and reduce vertical scrolling.',
      generatedAt,
    });
  }

  // Rule 4: High median completion time
  if (
    overview.submittedSessions >= cfg.minSampleSize &&
    overview.medianCompletionTimeSeconds !== null &&
    overview.medianCompletionTimeSeconds > cfg.highMedianCompletionSeconds
  ) {
    insights.push({
      type: 'HIGH_MEDIAN_COMPLETION_TIME',
      formId: String(formId),
      fieldId: null,
      severity: 'low',
      title: 'Respondents are spending longer than expected to complete the form',
      rule: `Median completion time > ${cfg.highMedianCompletionSeconds}s with completed sessions >= ${cfg.minSampleSize}`,
      evidence: {
        completedSessions: overview.submittedSessions,
        medianCompletionTimeSeconds: overview.medianCompletionTimeSeconds,
        avgCompletionTimeSeconds: overview.avgCompletionTimeSeconds,
        thresholdSeconds: cfg.highMedianCompletionSeconds,
      },
      recommendation: 'Review field count, simplify complex multi-part questions, and add clear helper text.',
      generatedAt,
    });
  }

  // Rule 5: Optional field has high observed exit association
  for (const field of fieldMetrics) {
    if (
      !field.required &&
      field.reachedSessions >= cfg.minSampleSize &&
      field.exitAssociationRate !== null &&
      field.exitAssociationRate >= cfg.optionalFieldExitRatePercent
    ) {
      insights.push({
        type: 'OPTIONAL_FIELD_EXIT_ASSOCIATION',
        formId: String(formId),
        fieldId: field.fieldId,
        severity: 'medium',
        title: `Many sessions ended after optional field "${field.label}" was reached`,
        rule: `Optional field exit association >= ${cfg.optionalFieldExitRatePercent}% with reached sessions >= ${cfg.minSampleSize}`,
        evidence: {
          reachedSessions: field.reachedSessions,
          exitAfterFieldCount: field.exitAfterFieldCount,
          exitAssociationRate: field.exitAssociationRate,
        },
        recommendation: `Consider whether optional field "${field.label}" is necessary or move it later in the form.`,
        generatedAt,
      });
    }
  }

  return {
    insights,
    lowVolumeNotice:
      overview.views < cfg.minSampleSize
        ? `Only ${overview.views} session${overview.views === 1 ? '' : 's'} observed in this period (minimum ${cfg.minSampleSize} required before heuristic insights trigger). Treat percentages as directional.`
        : null,
    thresholds: cfg,
    heuristicNote:
      'Insights are transparent, rule-based observations using minimum sample thresholds. Observed associations do not prove direct causation.',
  };
}
