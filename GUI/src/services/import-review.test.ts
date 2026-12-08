import api from 'services/api-dev';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchImportReviewDetails, fetchImportReviews, fetchImportUrlRules, parseJsonColumn } from './import-review';

vi.mock('services/api-dev', () => ({
  default: { post: vi.fn() },
}));

const post = vi.mocked(api.post);

describe('parseJsonColumn', () => {
  it('parses JSON text and falls back on empty or broken values', () => {
    expect(parseJsonColumn('["a"]', [])).toEqual(['a']);
    expect(parseJsonColumn(null, [])).toEqual([]);
    expect(parseJsonColumn('{broken', ['fallback'])).toEqual(['fallback']);
    expect(parseJsonColumn(['already parsed'], [])).toEqual(['already parsed']);
  });
});

describe('import review requests', () => {
  beforeEach(() => post.mockReset());

  it('sends list filters and maps the sort column', async () => {
    post.mockResolvedValue({
      data: { response: [{ reviewId: 'r1', totalPages: '3', totalCount: '25' }] },
    });

    const result = await fetchImportReviews({ pageIndex: 1, pageSize: 10 }, [{ id: 'serviceName', desc: true }], {
      search: 'address',
      status: 'PENDING',
      finding: 'URL',
    });

    expect(post).toHaveBeenCalledWith(expect.stringContaining('/services/import-review/list'), {
      page: 2,
      page_size: 10,
      sorting: 'name desc',
      search: 'address',
      status: 'PENDING',
      finding: 'URL',
    });
    expect(result).toMatchObject({ totalPages: 3, totalCount: 25 });
  });

  it('parses the JSON columns of review details', async () => {
    post.mockResolvedValue({
      data: {
        response: {
          reviewId: 'r1',
          detectedUrls: '[{"method":"GET","url":"https://a.ee/x","path":["url"]}]',
          detectedScripts: '[]',
          structureErrorPath: null,
          decisionUrls: '["https://b.ee/y"]',
        },
      },
    });

    const details = await fetchImportReviewDetails('r1');

    expect(details.detectedUrls).toEqual([{ method: 'GET', url: 'https://a.ee/x', path: ['url'] }]);
    expect(details.detectedScripts).toEqual([]);
    expect(details.structureErrorPath).toEqual([]);
    expect(details.decisionUrls).toEqual(['https://b.ee/y']);
  });

  it('defaults URL rule sorting to the newest rules first', async () => {
    post.mockResolvedValue({ data: { response: [] } });

    await fetchImportUrlRules('stat', 'ALLOWED', []);

    expect(post).toHaveBeenCalledWith(expect.stringContaining('/services/import-review/url-rules/list'), {
      search: 'stat',
      rule_type: 'ALLOWED',
      sorting: '',
    });
  });
});
