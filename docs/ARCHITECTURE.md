# FormFlow Architecture & Event Specification

## Data Separation Model

```text
Respondent Browser
  ├── POST /api/public/forms/:slug/responses  ──► Response Collection (answers only)
  ├── POST /api/events/track                  ──► AnalyticsSession + AnalyticsEvent (metadata only)
  └── Optional gtag.js                        ──► Google Analytics 4 Property (aggregate web traffic)
```

## Event Taxonomy Allowlist
| Event | Trigger | Key Properties |
|---|---|---|
| `form_view` | Published form loads | `formId`, `sessionId`, `eventTime` |
| `form_start` | First meaningful field interaction | `formId`, `sessionId` |
| `field_focus` | Field gains focus | `fieldId`, `fieldType` |
| `field_blur` | Field loses focus | `fieldId`, `fieldType` |
| `field_complete` | Field passes client validation | `fieldId`, `fieldType` |
| `field_error` | Validation error displayed | `fieldId`, `fieldType`, `metadata.errorCategory` |
| `form_submit_attempt` | Respondent clicks submit | `formId`, `sessionId` |
| `form_submit` | Server confirms accepted response | `formId`, `sessionId`, `metadata.submissionId` |
| `form_abandon` | Derived past inactivity window without submit | `formId`, `sessionId`, `inactivityWindowMinutes` |
