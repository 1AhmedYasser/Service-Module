import { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';

import {
  canDecide,
  getDecisionReasonText,
  getImportSubmitToast,
  getReviewCheckMode,
  getReviewItemKeys,
  getSummaryFindings,
  nextSorting,
} from './import-review';

const t = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key) as unknown as TFunction;

const findings = {
  status: 'PENDING' as const,
  detectedUrls: [
    { method: 'GET', url: 'https://a.ee/x', path: ['nodes', '0', 'url'] },
    { method: 'POST', url: 'https://b.ee/y', path: ['nodes', '1', 'url'] },
  ],
  detectedScripts: [{ code: 'return input.trim();', path: ['nodes', '2', 'code'] }],
};

describe('canDecide', () => {
  const allChecked = new Set(getReviewItemKeys(findings));

  it('requires every finding to be checked and a non-empty reason', () => {
    expect(canDecide(findings, allChecked, 'Reviewed')).toBe(true);
    expect(canDecide(findings, allChecked, '   ')).toBe(false);
    expect(canDecide(findings, new Set(['url-0', 'url-1']), 'Reviewed')).toBe(false);
  });

  it('only needs a reason when nothing was detected', () => {
    expect(canDecide({ ...findings, detectedUrls: [], detectedScripts: [] }, new Set(), 'No findings')).toBe(true);
  });

  it('never allows deciding a review that already has a decision', () => {
    expect(canDecide({ ...findings, status: 'APPROVED' }, allChecked, 'Reviewed')).toBe(false);
  });
});

describe('getDecisionReasonText', () => {
  it('shows the administrator reason for manual decisions', () => {
    expect(
      getDecisionReasonText(
        { decisionType: 'MANUAL', decisionCode: null, decisionReason: 'All URLs reviewed.', decisionUrls: [] },
        t,
      ),
    ).toBe('All URLs reviewed.');
  });

  it('uses the fixed template for automatic decisions and lists each blocked URL once', () => {
    expect(
      getDecisionReasonText(
        {
          decisionType: 'AUTOMATIC',
          decisionCode: 'AUTO_BLOCKED',
          decisionReason: null,
          decisionUrls: ['https://b.ee/y', 'https://b.ee/y', 'https://c.ee/z'],
        },
        t,
      ),
    ).toBe('importReview.automaticReason.AUTO_BLOCKED {"urls":"https://b.ee/y, https://c.ee/z"}');
  });
});

describe('getReviewCheckMode', () => {
  it('lets administrators check findings only on pending imports', () => {
    expect(getReviewCheckMode(true, null)).toBe('edit');
    expect(getReviewCheckMode(false, 'MANUAL')).toBe('done');
    expect(getReviewCheckMode(false, 'AUTOMATIC')).toBe('hidden');
    expect(getReviewCheckMode(false, null)).toBe('hidden');
  });
});

describe('getSummaryFindings', () => {
  it('lists findings in the order shown in the table', () => {
    expect(getSummaryFindings({ hasUrls: true, hasScripts: true, structureValid: false })).toEqual([
      'URL',
      'STRUCTURE',
      'SCRIPT',
    ]);
    expect(getSummaryFindings({ hasUrls: false, hasScripts: false, structureValid: true })).toEqual([]);
  });
});

describe('nextSorting', () => {
  it('cycles ascending, descending and unsorted', () => {
    const asc = nextSorting([], 'status');
    const desc = nextSorting(asc, 'status');

    expect(asc).toEqual([{ id: 'status', desc: false }]);
    expect(desc).toEqual([{ id: 'status', desc: true }]);
    expect(nextSorting(desc, 'status')).toEqual([]);
    expect(nextSorting(desc, 'serviceName')).toEqual([{ id: 'serviceName', desc: false }]);
  });
});

describe('getImportSubmitToast', () => {
  const reviews = (...statuses: Array<'APPROVED' | 'PENDING' | 'BLOCKED'>) => statuses.map((status) => ({ status }));

  it('says a service was imported as a Draft when it was approved automatically', () => {
    expect(getImportSubmitToast(reviews('APPROVED'), t)).toEqual({
      type: 'success',
      title: 'importReview.submit.result.approved {"count":1}',
      summary: null,
    });
  });

  it('says services were submitted for review when they wait for an administrator', () => {
    expect(getImportSubmitToast(reviews('PENDING', 'PENDING'), t)).toMatchObject({
      type: 'success',
      title: 'importReview.submit.result.pending {"count":2}',
    });
  });

  it('warns when a service was blocked', () => {
    expect(getImportSubmitToast(reviews('BLOCKED'), t)).toMatchObject({
      type: 'warning',
      title: 'importReview.submit.result.blocked {"count":1}',
    });
  });

  it('summarises each outcome of a mixed import', () => {
    expect(getImportSubmitToast(reviews('BLOCKED', 'APPROVED', 'PENDING', 'APPROVED'), t)).toEqual({
      type: 'warning',
      title: 'importReview.submit.result.mixed',
      summary:
        'importReview.submit.summary.approved {"count":2}, importReview.submit.summary.pending {"count":1}, importReview.submit.summary.blocked {"count":1}',
    });
  });
});
