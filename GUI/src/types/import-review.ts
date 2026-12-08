export type ImportReviewStatus = 'PENDING' | 'APPROVED' | 'BLOCKED';
export type ImportReviewDecision = Exclude<ImportReviewStatus, 'PENDING'>;
export type ImportReviewFinding = 'URL' | 'SCRIPT' | 'STRUCTURE';
export type ImportUrlRuleType = 'ALLOWED' | 'BLOCKED';

export type ImportReviewDecisionCode = 'AUTO_APPROVED_ALL_ALLOWED' | 'AUTO_APPROVED_NO_URLS' | 'AUTO_BLOCKED';

export type ImportReviewStructureError =
  'INVALID_JSON' | 'MISSING_NODES_OR_EDGES' | 'UNKNOWN_NODE_TYPE' | 'BUILD_FAILED';

export type JsonPath = string[];

export interface DetectedUrl {
  readonly method: string | null;
  readonly url: string;
  readonly path: JsonPath;
}

export interface DetectedScript {
  readonly code: string;
  readonly path: JsonPath;
}

export interface ImportReviewSummary {
  readonly reviewId: string;
  readonly serviceName: string;
  readonly createdAt: string;
  readonly status: ImportReviewStatus;
  readonly decisionType: 'AUTOMATIC' | 'MANUAL' | null;
  readonly structureValid: boolean;
  readonly hasUrls: boolean;
  readonly hasScripts: boolean;
  readonly submittedByName: string | null;
  readonly totalPages: number;
  readonly totalCount: number;
}

export interface ImportReviewDetails {
  readonly reviewId: string;
  readonly serviceName: string;
  readonly createdAt: string;
  readonly status: ImportReviewStatus;
  readonly originalJson: string;
  readonly structureValid: boolean;
  readonly structureError: ImportReviewStructureError | null;
  readonly structureErrorPath: JsonPath;
  readonly detectedUrls: DetectedUrl[];
  readonly detectedScripts: DetectedScript[];
  readonly decisionType: 'AUTOMATIC' | 'MANUAL' | null;
  readonly decisionCode: ImportReviewDecisionCode | null;
  readonly decisionReason: string | null;
  readonly decisionUrls: string[];
  readonly decidedByName: string | null;
  readonly decidedAt: string | null;
  readonly submittedByName: string | null;
  readonly createdServiceId: string | null;
}

export interface ImportReviewFilters {
  readonly search: string;
  readonly status: ImportReviewStatus | '';
  readonly finding: ImportReviewFinding | '';
}

export interface ImportUrlRule {
  readonly id: number;
  readonly url: string;
  readonly ruleType: ImportUrlRuleType;
  readonly reason: string;
  readonly createdAt: string;
}

export interface ImportSubmissionService {
  readonly fileName: string;
  readonly originalJson: string;
  readonly flowData: string | null;
  readonly content: unknown;
  readonly subServices: Array<{ suffix: string; content: unknown }>;
  readonly buildError: string | null;
}
