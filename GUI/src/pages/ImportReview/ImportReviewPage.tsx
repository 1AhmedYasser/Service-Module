import { PaginationState, SortingState } from '@tanstack/react-table';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import { Button, FormSelect, Modal } from 'components';
import ServicesPagination from 'components/ServicesTable/ServicesPagination';
import withAuthorization, { ROLES } from 'hoc/with-authorization';
import { FC, Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdClose, MdKeyboardArrowDown, MdKeyboardArrowRight } from 'react-icons/md';
import { fetchImportReviewDetails, fetchImportReviews, submitImportDecision } from 'services/import-review';
import useStore from 'store/store';
import useToastStore from 'store/toasts.store';
import {
  ImportReviewDecision,
  ImportReviewDetails,
  ImportReviewFilters,
  ImportReviewFinding,
  ImportReviewStatus,
  ImportReviewSummary,
} from 'types/import-review';
import {
  EMPTY_REVIEW_DRAFT,
  formatImportTime,
  getSummaryFindings,
  nextSorting,
  ReviewDraft,
} from 'utils/import-review';

import AddUrlRuleModal from './AddUrlRuleModal';
import { ImportFindingChip, ImportReviewStatusChip } from './ImportReviewChips';
import ImportReviewDetailsPanel from './ImportReviewDetailsPanel';
import SortableHeader from './SortableHeader';

import 'components/ServicesTable/ServicesTable.scss';
import './ImportReview.scss';

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];
const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_FILTERS: ImportReviewFilters = { search: '', status: '', finding: '' };
const STATUSES: ImportReviewStatus[] = ['PENDING', 'APPROVED', 'BLOCKED'];
const FINDINGS: ImportReviewFinding[] = ['URL', 'SCRIPT', 'STRUCTURE'];
const SORTABLE_COLUMNS = ['serviceName', 'createdAt', 'status'] as const;

type DetailsState = ImportReviewDetails | 'loading' | 'error';
type LoadState = 'loading' | 'success' | 'error';

const ImportReviewPage: FC = () => {
  const { t } = useTranslation();
  const [reviews, setReviews] = useState<ImportReviewSummary[]>([]);
  const isAdmin = useStore((state) => state.userInfo?.authorities.includes(ROLES.ROLE_ADMINISTRATOR) ?? false);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [filters, setFilters] = useState<ImportReviewFilters>(DEFAULT_FILTERS);
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());
  const [details, setDetails] = useState<Record<string, DetailsState>>({});
  const [drafts, setDrafts] = useState<Record<string, ReviewDraft>>({});
  const [pendingDecision, setPendingDecision] = useState<{ reviewId: string; decision: ImportReviewDecision } | null>(
    null,
  );
  const [isDeciding, setIsDeciding] = useState(false);
  const [ruleUrl, setRuleUrl] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoadState((current) => (current === 'success' ? current : 'loading'));
    try {
      const result = await fetchImportReviews(pagination, sorting, filters);
      setReviews(result.reviews);
      setTotalPages(result.totalPages);
      setTotalCount(result.totalCount);
      setLoadState('success');
    } catch (error) {
      console.error(error);
      setLoadState('error');
    }
  }, [pagination, sorting, filters]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === filters.search) return;
    const timeout = setTimeout(() => {
      setFilters((current) => ({ ...current, search: trimmed }));
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [search, filters.search]);

  const loadDetails = useCallback(async (reviewId: string) => {
    setDetails((current) => ({ ...current, [reviewId]: current[reviewId] ?? 'loading' }));
    try {
      const loaded = await fetchImportReviewDetails(reviewId);
      setDetails((current) => ({ ...current, [reviewId]: loaded }));
    } catch (error) {
      console.error(error);
      setDetails((current) => ({ ...current, [reviewId]: 'error' }));
    }
  }, []);

  const toggleExpanded = (reviewId: string) => {
    const next = new Set(expandedIds);
    if (next.has(reviewId)) {
      next.delete(reviewId);
    } else {
      next.add(reviewId);
      if (!details[reviewId] || details[reviewId] === 'error') void loadDetails(reviewId);
    }
    setExpandedIds(next);
  };

  const changeFilters = (next: Partial<ImportReviewFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  };

  const toggleSort = (columnId: string) => {
    setSorting((current) => nextSorting(current, columnId));
    setPagination((value) => ({ ...value, pageIndex: 0 }));
  };

  const confirmDecision = async () => {
    if (!pendingDecision) return;
    const { reviewId, decision } = pendingDecision;
    setIsDeciding(true);
    try {
      await submitImportDecision(reviewId, decision, drafts[reviewId]?.reason ?? '');
      useToastStore
        .getState()
        .success({ title: t(decision === 'APPROVED' ? 'importReview.toast.approved' : 'importReview.toast.blocked') });
      setDrafts((current) => {
        const next = { ...current };
        delete next[reviewId];
        return next;
      });
      setPendingDecision(null);
      await Promise.all([loadDetails(reviewId), loadReviews()]);
    } catch (error) {
      console.error(error);
      const alreadyDecided = isAxiosError(error) && error.response?.status === 409;
      useToastStore.getState().error({
        title: t(alreadyDecided ? 'importReview.toast.alreadyDecided' : 'importReview.toast.decisionFailed'),
      });
      setPendingDecision(null);
      if (alreadyDecided) await Promise.all([loadDetails(reviewId), loadReviews()]);
    } finally {
      setIsDeciding(false);
    }
  };

  const statusOptions = useMemo(
    () => [
      { value: '', label: t('importReview.filters.allStatuses') },
      ...STATUSES.map((status) => ({ value: status as string, label: t(`importReview.status.${status}`) })),
    ],
    [t],
  );
  const findingOptions = useMemo(
    () => [
      { value: '', label: t('importReview.filters.allFindings') },
      ...FINDINGS.map((finding) => ({ value: finding as string, label: t(`importReview.finding.${finding}`) })),
    ],
    [t],
  );

  const decisionAppearance = pendingDecision?.decision === 'APPROVED' ? 'primary' : 'error';
  const confirmAppearance = isDeciding ? 'loading' : decisionAppearance;
  const hasActiveFilters = filters.search !== '' || filters.status !== '' || filters.finding !== '';
  const columnLabels: Record<(typeof SORTABLE_COLUMNS)[number], string> = {
    serviceName: t('importReview.columns.serviceName'),
    createdAt: t('importReview.columns.importTime'),
    status: t('importReview.columns.status'),
  };

  const renderStatusRow = () => {
    let content: string | null = null;
    if (loadState === 'loading') content = t('global.loading');
    else if (loadState === 'error') content = t('importReview.loadError');
    else if (reviews.length === 0) content = t(hasActiveFilters ? 'importReview.noMatch' : 'importReview.empty');
    if (!content) return null;
    return (
      <tr>
        <td colSpan={5} className="import-review-table__message">
          {content}
          {loadState === 'error' && (
            <Button appearance="text" onClick={() => void loadReviews()}>
              {t('importReview.retry')}
            </Button>
          )}
        </td>
      </tr>
    );
  };

  const renderDetails = (reviewId: string) => {
    const state = details[reviewId];
    if (!state || state === 'loading') {
      return <p className="import-review-details__message">{t('importReview.details.loading')}</p>;
    }
    if (state === 'error') {
      return (
        <p className="import-review-details__message">
          {t('importReview.details.loadError')}
          <Button appearance="text" onClick={() => void loadDetails(reviewId)}>
            {t('importReview.retry')}
          </Button>
        </p>
      );
    }
    return (
      <ImportReviewDetailsPanel
        details={state}
        isAdmin={isAdmin}
        draft={drafts[reviewId] ?? EMPTY_REVIEW_DRAFT}
        onDraftChange={(draft) => setDrafts((current) => ({ ...current, [reviewId]: draft }))}
        onDecide={(decision) => setPendingDecision({ reviewId, decision })}
        onAddUrlRule={setRuleUrl}
      />
    );
  };

  return (
    <div className="overview-page import-review-page">
      <div>
        <h1>{t('importReview.title')}</h1>
        {!isAdmin && loadState === 'success' && (
          <p className="import-review-page__subtitle">{t('importReview.designerSubtitle')}</p>
        )}
      </div>

      <section className="services-panel services-panel--filters">
        <div className="services-filter-bar">
          <input
            type="search"
            className="services-filter-bar__search"
            value={search}
            placeholder={t('importReview.searchPlaceholder') ?? ''}
            aria-label={t('importReview.searchLabel') ?? ''}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="services-filter-bar__select">
            <FormSelect
              name="status"
              label={t('importReview.filters.statusLabel')}
              hideLabel
              options={statusOptions}
              defaultValue={filters.status}
              onSelectionChange={(selection) =>
                selection && changeFilters({ status: selection.value as ImportReviewFilters['status'] })
              }
            />
          </div>
          <div className="services-filter-bar__select">
            <FormSelect
              name="finding"
              label={t('importReview.filters.findingLabel')}
              hideLabel
              options={findingOptions}
              defaultValue={filters.finding}
              onSelectionChange={(selection) =>
                selection && changeFilters({ finding: selection.value as ImportReviewFilters['finding'] })
              }
            />
          </div>
          {(hasActiveFilters || search.trim() !== '') && (
            <button
              type="button"
              className="services-filter-bar__clear"
              aria-label={t('importReview.filters.clear') ?? ''}
              title={t('importReview.filters.clear') ?? ''}
              onClick={() => {
                setSearch('');
                changeFilters(DEFAULT_FILTERS);
              }}
            >
              <MdClose />
            </button>
          )}
        </div>
      </section>

      <section className="services-panel services-panel--table">
        <div className="services-table" aria-busy={loadState === 'loading'}>
          <table className="data-table services-table__table import-review-table">
            <colgroup>
              <col className="services-table__col--expander" />
              <col className="import-review-table__col--name" />
              <col className="import-review-table__col--time" />
              <col className="import-review-table__col--status" />
              <col className="import-review-table__col--findings" />
            </colgroup>
            <thead>
              <tr>
                {SORTABLE_COLUMNS.map((columnId) => (
                  <SortableHeader
                    key={columnId}
                    columnId={columnId}
                    label={columnLabels[columnId]}
                    sorting={sorting}
                    onSort={toggleSort}
                    colSpan={columnId === 'serviceName' ? 2 : undefined}
                  />
                ))}
                <th>
                  <span className="services-table__header">{t('importReview.columns.findings')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loadState === 'success' &&
                reviews.map((review) => {
                  const isExpanded = expandedIds.has(review.reviewId);
                  const findings = getSummaryFindings(review);
                  const rowClassName = clsx('services-table__row', isExpanded && 'services-table__row--expanded');
                  return (
                    <Fragment key={review.reviewId}>
                      <tr className={rowClassName}>
                        <td className="services-table__col--expander">
                          <button
                            type="button"
                            className="services-table__expander"
                            aria-expanded={isExpanded}
                            aria-label={t(isExpanded ? 'importReview.collapse' : 'importReview.expand') ?? ''}
                            onClick={() => toggleExpanded(review.reviewId)}
                          >
                            {isExpanded ? <MdKeyboardArrowDown /> : <MdKeyboardArrowRight />}
                          </button>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="services-table__service-link"
                            title={review.serviceName}
                            onClick={() => toggleExpanded(review.reviewId)}
                          >
                            {review.serviceName}
                          </button>
                        </td>
                        <td>{formatImportTime(review.createdAt, t)}</td>
                        <td>
                          <ImportReviewStatusChip status={review.status} />
                        </td>
                        <td>
                          {findings.length === 0 ? (
                            '—'
                          ) : (
                            <span className="import-review-table__findings">
                              {findings.map((finding) => (
                                <ImportFindingChip key={finding} finding={finding} />
                              ))}
                            </span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className={clsx(rowClassName, 'services-table__details-row')}>
                          <td colSpan={5}>{renderDetails(review.reviewId)}</td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              {renderStatusRow()}
            </tbody>
          </table>
        </div>
        <ServicesPagination
          pageIndex={pagination.pageIndex}
          pageSize={pagination.pageSize}
          pageCount={totalPages}
          totalCount={totalCount}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageChange={(pageIndex) => setPagination((current) => ({ ...current, pageIndex }))}
          onPageSizeChange={(pageSize) => setPagination({ pageIndex: 0, pageSize })}
        />
      </section>

      {pendingDecision && (
        <Modal
          title={t(
            pendingDecision.decision === 'APPROVED'
              ? 'importReview.confirmDialog.approveTitle'
              : 'importReview.confirmDialog.blockTitle',
          )}
          onClose={() => {
            if (!isDeciding) setPendingDecision(null);
          }}
          footer={
            <>
              <Button appearance="secondary" disabled={isDeciding} onClick={() => setPendingDecision(null)}>
                {t('importReview.confirmDialog.cancel')}
              </Button>
              <Button appearance={confirmAppearance} onClick={() => void confirmDecision()}>
                {t(
                  pendingDecision.decision === 'APPROVED'
                    ? 'importReview.confirmDialog.approve'
                    : 'importReview.confirmDialog.block',
                )}
              </Button>
            </>
          }
        >
          <p>{t('importReview.confirmDialog.body')}</p>
        </Modal>
      )}

      {ruleUrl !== null && (
        <AddUrlRuleModal initialUrl={ruleUrl} onClose={() => setRuleUrl(null)} onSaved={() => undefined} />
      )}
    </div>
  );
};

const AuthorizedImportReviewPage = withAuthorization(ImportReviewPage, [
  ROLES.ROLE_ADMINISTRATOR,
  ROLES.ROLE_SERVICE_MANAGER,
]);
export default AuthorizedImportReviewPage;
