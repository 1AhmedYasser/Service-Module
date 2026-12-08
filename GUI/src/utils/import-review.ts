import { SortingState } from '@tanstack/react-table';
import { format } from 'date-fns';
import { TFunction } from 'i18next';
import { ImportReviewDetails, ImportReviewStatus, ImportReviewSummary } from 'types/import-review';

export const getReviewItemKeys = (details: Pick<ImportReviewDetails, 'detectedUrls' | 'detectedScripts'>): string[] => [
  ...details.detectedUrls.map((_, index) => `url-${index}`),
  ...details.detectedScripts.map((_, index) => `script-${index}`),
];

export const canDecide = (
  details: Pick<ImportReviewDetails, 'status' | 'detectedUrls' | 'detectedScripts'>,
  checkedItems: ReadonlySet<string>,
  reason: string,
): boolean =>
  details.status === 'PENDING' &&
  reason.trim() !== '' &&
  getReviewItemKeys(details).every((key) => checkedItems.has(key));

export const getDecisionReasonText = (
  details: Pick<ImportReviewDetails, 'decisionType' | 'decisionCode' | 'decisionReason' | 'decisionUrls'>,
  t: TFunction,
): string => {
  if (details.decisionType !== 'AUTOMATIC' || !details.decisionCode) return details.decisionReason ?? '';
  const urls = [...new Set(details.decisionUrls)].join(', ');
  return t(`importReview.automaticReason.${details.decisionCode}`, { urls });
};

export const formatImportTime = (value: string | null | undefined, t: TFunction): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return t('importReview.dateTime', { date: format(date, 'dd.MM.yyyy'), time: format(date, 'HH:mm') });
};

export const getSummaryFindings = (review: Pick<ImportReviewSummary, 'hasUrls' | 'hasScripts' | 'structureValid'>) =>
  [
    review.hasUrls ? ('URL' as const) : null,
    review.structureValid ? null : ('STRUCTURE' as const),
    review.hasScripts ? ('SCRIPT' as const) : null,
  ].filter((finding): finding is 'URL' | 'STRUCTURE' | 'SCRIPT' => finding !== null);

export type ReviewDraft = {
  readonly checked: ReadonlySet<string>;
  readonly reason: string;
};

export const EMPTY_REVIEW_DRAFT: ReviewDraft = { checked: new Set(), reason: '' };

export type SortDirection = 'asc' | 'desc' | null;

export const getSortDirection = (sorting: SortingState, columnId: string): SortDirection => {
  const [current] = sorting;
  if (current?.id !== columnId) return null;
  return current.desc ? 'desc' : 'asc';
};

export const nextSorting = (sorting: SortingState, columnId: string): SortingState => {
  const direction = getSortDirection(sorting, columnId);
  if (direction === null) return [{ id: columnId, desc: false }];
  if (direction === 'asc') return [{ id: columnId, desc: true }];
  return [];
};

export const getReviewCheckMode = (
  canReview: boolean,
  decisionType: ImportReviewDetails['decisionType'],
): 'edit' | 'done' | 'hidden' => {
  if (canReview) return 'edit';
  return decisionType === 'MANUAL' ? 'done' : 'hidden';
};

const IMPORT_RESULT_ORDER: Record<ImportReviewStatus, 'approved' | 'pending' | 'blocked'> = {
  APPROVED: 'approved',
  PENDING: 'pending',
  BLOCKED: 'blocked',
};

export const getImportSubmitToast = (
  submitted: ReadonlyArray<{ status: ImportReviewStatus }>,
  t: TFunction,
): { type: 'success' | 'warning'; title: string; summary: string | null } => {
  const counts = (Object.keys(IMPORT_RESULT_ORDER) as ImportReviewStatus[])
    .map((status) => ({ key: IMPORT_RESULT_ORDER[status], count: submitted.filter((r) => r.status === status).length }))
    .filter(({ count }) => count > 0);
  const type = counts.some(({ key }) => key === 'blocked') ? 'warning' : 'success';

  if (counts.length === 1) {
    const [{ key, count }] = counts;
    return { type, title: t(`importReview.submit.result.${key}`, { count }), summary: null };
  }

  return {
    type,
    title: t('importReview.submit.result.mixed'),
    summary: counts.map(({ key, count }) => t(`importReview.submit.summary.${key}`, { count })).join(', '),
  };
};
