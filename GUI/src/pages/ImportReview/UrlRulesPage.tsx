import { SortingState } from '@tanstack/react-table';
import { Button, FormSelect, Modal } from 'components';
import withAuthorization, { ROLES } from 'hoc/with-authorization';
import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdClose, MdDeleteOutline } from 'react-icons/md';
import { fetchImportUrlRules, removeImportUrlRule } from 'services/import-review';
import useStore from 'store/store';
import useToastStore from 'store/toasts.store';
import { ImportUrlRule, ImportUrlRuleType } from 'types/import-review';
import { nextSorting } from 'utils/import-review';

import AddUrlRuleModal from './AddUrlRuleModal';
import SortableHeader from './SortableHeader';

import 'components/ServicesTable/ServicesTable.scss';
import './ImportReview.scss';

const SEARCH_DEBOUNCE_MS = 300;
const RULE_TYPES: ImportUrlRuleType[] = ['ALLOWED', 'BLOCKED'];
const SORTABLE_COLUMNS = ['url', 'ruleType', 'reason'] as const;

type LoadState = 'loading' | 'success' | 'error';

const UrlRulesPage: FC = () => {
  const { t } = useTranslation();
  const [rules, setRules] = useState<ImportUrlRule[]>([]);
  const isAdmin = useStore((state) => state.userInfo?.authorities.includes(ROLES.ROLE_ADMINISTRATOR) ?? false);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ruleType, setRuleType] = useState<ImportUrlRuleType | ''>('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<ImportUrlRule | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadRules = useCallback(async () => {
    setLoadState((current) => (current === 'success' ? current : 'loading'));
    try {
      setRules(await fetchImportUrlRules(appliedSearch, ruleType, sorting));
      setLoadState('success');
    } catch (error) {
      console.error(error);
      setLoadState('error');
    }
  }, [appliedSearch, ruleType, sorting]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  useEffect(() => {
    const timeout = setTimeout(() => setAppliedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [search]);

  const toggleSort = (columnId: string) => setSorting((current) => nextSorting(current, columnId));

  const deleteRule = async () => {
    if (!ruleToDelete) return;
    setIsDeleting(true);
    try {
      await removeImportUrlRule(ruleToDelete.id);
      useToastStore.getState().success({ title: t('urlRules.toast.deleted') });
      setRuleToDelete(null);
      await loadRules();
    } catch (error) {
      console.error(error);
      useToastStore.getState().error({ title: t('urlRules.toast.deleteFailed') });
    } finally {
      setIsDeleting(false);
    }
  };

  const ruleOptions = useMemo(
    () => [
      { value: '', label: t('urlRules.allRules') },
      ...RULE_TYPES.map((type) => ({ value: type as string, label: t(`urlRules.types.${type}`) })),
    ],
    [t],
  );

  const columnLabels: Record<(typeof SORTABLE_COLUMNS)[number], string> = {
    url: t('urlRules.columns.url'),
    ruleType: t('urlRules.columns.rule'),
    reason: t('urlRules.columns.reason'),
  };
  const columnCount = isAdmin ? 4 : 3;
  const hasActiveFilters = appliedSearch !== '' || ruleType !== '';

  const renderStatusRow = () => {
    let content: string | null = null;
    if (loadState === 'loading') content = t('global.loading');
    else if (loadState === 'error') content = t('urlRules.loadError');
    else if (rules.length === 0) content = t(hasActiveFilters ? 'urlRules.noMatch' : 'urlRules.empty');
    if (!content) return null;
    return (
      <tr>
        <td colSpan={columnCount} className="import-review-table__message">
          {content}
          {loadState === 'error' && (
            <Button appearance="text" onClick={() => void loadRules()}>
              {t('importReview.retry')}
            </Button>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="overview-page import-review-page">
      <div className="import-review-page__heading">
        <h1>{t('urlRules.title')}</h1>
        {isAdmin && (
          <Button onClick={() => setIsAddModalVisible(true)} style={{ padding: '8px 20px' }}>
            {t('urlRules.add')}
          </Button>
        )}
      </div>

      <section className="services-panel services-panel--filters">
        <div className="services-filter-bar">
          <input
            type="search"
            className="services-filter-bar__search"
            value={search}
            placeholder={t('urlRules.searchPlaceholder') ?? ''}
            aria-label={t('urlRules.searchLabel') ?? ''}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="services-filter-bar__select">
            <FormSelect
              name="ruleType"
              label={t('urlRules.ruleFilterLabel')}
              hideLabel
              options={ruleOptions}
              defaultValue={ruleType}
              onSelectionChange={(selection) => selection && setRuleType(selection.value as ImportUrlRuleType | '')}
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
                setAppliedSearch('');
                setRuleType('');
              }}
            >
              <MdClose />
            </button>
          )}
        </div>
      </section>

      <section className="services-panel services-panel--table">
        <div className="services-table" aria-busy={loadState === 'loading'}>
          <table className="data-table services-table__table url-rules-table">
            <thead>
              <tr>
                {SORTABLE_COLUMNS.map((columnId) => (
                  <SortableHeader
                    key={columnId}
                    columnId={columnId}
                    label={columnLabels[columnId]}
                    sorting={sorting}
                    onSort={toggleSort}
                    className={`url-rules-table__col--${columnId}`}
                  />
                ))}
                {isAdmin && (
                  <th className="url-rules-table__col--actions">
                    <span className="services-table__header">{t('urlRules.columns.actions')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loadState === 'success' &&
                rules.map((rule) => (
                  <tr key={rule.id} className="services-table__row">
                    <td className="url-rules-table__url">{rule.url}</td>
                    <td>{t(`urlRules.types.${rule.ruleType}`)}</td>
                    <td>{rule.reason}</td>
                    {isAdmin && (
                      <td>
                        <button
                          type="button"
                          className="services-table__text-action"
                          onClick={() => setRuleToDelete(rule)}
                        >
                          <MdDeleteOutline aria-hidden />
                          {t('urlRules.delete')}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              {renderStatusRow()}
            </tbody>
          </table>
        </div>
      </section>

      {isAddModalVisible && (
        <AddUrlRuleModal onClose={() => setIsAddModalVisible(false)} onSaved={() => void loadRules()} />
      )}

      {ruleToDelete && (
        <Modal
          title={t('urlRules.deleteModal.title')}
          onClose={() => {
            if (!isDeleting) setRuleToDelete(null);
          }}
          footer={
            <>
              <Button appearance="secondary" disabled={isDeleting} onClick={() => setRuleToDelete(null)}>
                {t('urlRules.deleteModal.cancel')}
              </Button>
              <Button appearance={isDeleting ? 'loading' : 'error'} onClick={() => void deleteRule()}>
                {t('urlRules.deleteModal.confirm')}
              </Button>
            </>
          }
        >
          <p>{t('urlRules.deleteModal.body')}</p>
          <p className="url-rules-delete__url">{ruleToDelete.url}</p>
        </Modal>
      )}
    </div>
  );
};

const AuthorizedUrlRulesPage = withAuthorization(UrlRulesPage, [ROLES.ROLE_ADMINISTRATOR, ROLES.ROLE_SERVICE_MANAGER]);
export default AuthorizedUrlRulesPage;
