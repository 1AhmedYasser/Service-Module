import { PaginationState, SortingState } from '@tanstack/react-table';
import {
  addImportUrlRule,
  decideImportReview,
  deleteImportUrlRule,
  getImportReviewDetails,
  getImportReviews,
  getImportUrlRules,
  submitImportReview,
} from 'resources/api-constants';
import api from 'services/api-dev';
import {
  DetectedScript,
  DetectedUrl,
  ImportReviewDecision,
  ImportReviewDetails,
  ImportReviewFilters,
  ImportReviewStatus,
  ImportReviewSummary,
  ImportSubmissionService,
  ImportUrlRule,
  ImportUrlRuleType,
} from 'types/import-review';

export const parseJsonColumn = <T>(value: unknown, fallback: T): T => {
  if (value == null || value === '') return fallback;
  if (typeof value !== 'string') return value as T;
  try {
    return (JSON.parse(value) as T) ?? fallback;
  } catch {
    return fallback;
  }
};

const toSorting = (sorting: SortingState, columnMap: Record<string, string>, fallback: string): string => {
  const [first] = sorting;
  if (!first || !columnMap[first.id]) return fallback;
  return `${columnMap[first.id]} ${first.desc ? 'desc' : 'asc'}`;
};

export type ImportSubmissionResult = Array<{ reviewId: string; serviceName: string; status: ImportReviewStatus }>;

export const submitServicesForReview = async (services: ImportSubmissionService[]): Promise<ImportSubmissionResult> => {
  const { data } = await api.post<{ response: ImportSubmissionResult }>(submitImportReview(), {
    services,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return data.response ?? [];
};

export const fetchImportReviews = async (
  pagination: PaginationState,
  sorting: SortingState,
  filters: ImportReviewFilters,
): Promise<{ reviews: ImportReviewSummary[]; totalPages: number; totalCount: number }> => {
  const { data } = await api.post<{ response: ImportReviewSummary[] }>(getImportReviews(), {
    page: pagination.pageIndex + 1,
    page_size: pagination.pageSize,
    sorting: toSorting(sorting, { serviceName: 'name', createdAt: 'created_at', status: 'status' }, 'created_at desc'),
    search: filters.search,
    status: filters.status,
    finding: filters.finding,
  });
  const reviews = data.response ?? [];
  return {
    reviews,
    totalPages: Number(reviews[0]?.totalPages ?? 0),
    totalCount: Number(reviews[0]?.totalCount ?? 0),
  };
};

type RawImportReviewDetails = Omit<
  ImportReviewDetails,
  'structureErrorPath' | 'detectedUrls' | 'detectedScripts' | 'decisionUrls'
> & {
  structureErrorPath: unknown;
  detectedUrls: unknown;
  detectedScripts: unknown;
  decisionUrls: unknown;
};

export const fetchImportReviewDetails = async (reviewId: string): Promise<ImportReviewDetails> => {
  const { data } = await api.post<{ response: RawImportReviewDetails }>(getImportReviewDetails(), {
    review_id: reviewId,
  });
  const raw = data.response;
  return {
    ...raw,
    structureErrorPath: parseJsonColumn<string[]>(raw.structureErrorPath, []),
    detectedUrls: parseJsonColumn<DetectedUrl[]>(raw.detectedUrls, []),
    detectedScripts: parseJsonColumn<DetectedScript[]>(raw.detectedScripts, []),
    decisionUrls: parseJsonColumn<string[]>(raw.decisionUrls, []),
  };
};

export const submitImportDecision = async (
  reviewId: string,
  decision: ImportReviewDecision,
  reason: string,
): Promise<void> => {
  await api.post(decideImportReview(), {
    review_id: reviewId,
    decision,
    reason: reason.trim(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
};

export const fetchImportUrlRules = async (
  search: string,
  ruleType: ImportUrlRuleType | '',
  sorting: SortingState,
): Promise<ImportUrlRule[]> => {
  const { data } = await api.post<{ response: ImportUrlRule[] }>(getImportUrlRules(), {
    search,
    rule_type: ruleType,
    sorting: toSorting(sorting, { url: 'url', ruleType: 'rule_type', reason: 'reason' }, ''),
  });
  return data.response ?? [];
};

export const createImportUrlRule = async (url: string, ruleType: ImportUrlRuleType, reason: string): Promise<void> => {
  await api.post(addImportUrlRule(), { url: url.trim(), rule_type: ruleType, reason: reason.trim() });
};

export const removeImportUrlRule = async (id: number): Promise<void> => {
  await api.post(deleteImportUrlRule(), { id });
};
