import { Button, Tooltip } from 'components';
import { FC, ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AiOutlineInfoCircle } from 'react-icons/ai';
import { MdCheck, MdCode, MdKeyboardArrowDown, MdKeyboardArrowUp } from 'react-icons/md';
import { Link } from 'react-router-dom';
import { ROUTES } from 'resources/routes-constants';
import { ImportReviewDecision, ImportReviewDetails, JsonPath } from 'types/import-review';
import {
  canDecide,
  formatImportTime,
  getDecisionReasonText,
  getReviewCheckMode,
  ReviewDraft,
} from 'utils/import-review';

import { ImportReviewStatusChip, StructureCheckChip } from './ImportReviewChips';
import JsonPreviewPanel, { PreviewTarget } from './JsonPreviewPanel';

type ImportReviewDetailsPanelProps = {
  readonly details: ImportReviewDetails;
  readonly isAdmin: boolean;
  readonly draft: ReviewDraft;
  readonly onDraftChange: (draft: ReviewDraft) => void;
  readonly onDecide: (decision: ImportReviewDecision) => void;
  readonly onAddUrlRule: (url: string) => void;
};

const InfoTip: FC<{ readonly content: ReactNode }> = ({ content }) => (
  <Tooltip content={<div className="import-review-tooltip">{content}</div>}>
    <span className="import-review-info" aria-hidden>
      <AiOutlineInfoCircle />
    </span>
  </Tooltip>
);

const FindingSection: FC<{
  readonly title: string;
  readonly tooltip: ReactNode;
  readonly children: ReactNode;
}> = ({ title, tooltip, children }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(true);
  const contentId = useId();

  return (
    <section className="import-review-card">
      <div className="import-review-card__header">
        <h4 className="import-review-card__title">
          {title}
          <InfoTip content={tooltip} />
        </h4>
        <button
          type="button"
          className="import-review-icon-button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          aria-label={t('importReview.sectionToggle', { section: title }) ?? ''}
          onClick={() => setIsOpen((open) => !open)}
        >
          {isOpen ? <MdKeyboardArrowUp /> : <MdKeyboardArrowDown />}
        </button>
      </div>
      {isOpen && (
        <div id={contentId} className="import-review-card__content">
          {children}
        </div>
      )}
    </section>
  );
};

const ShowInPreviewButton: FC<{ readonly onClick: () => void }> = ({ onClick }) => {
  const { t } = useTranslation();
  return (
    <button type="button" className="import-review-button import-review-button--outline" onClick={onClick}>
      <MdCode aria-hidden />
      {t('importReview.showInPreview')}
    </button>
  );
};

const ReviewCheck: FC<{
  readonly mode: 'edit' | 'done' | 'hidden';
  readonly label: string;
  readonly doneLabel: string;
  readonly checked: boolean;
  readonly onToggle: () => void;
}> = ({ mode, label, doneLabel, checked, onToggle }) => {
  const id = useId();
  if (mode === 'hidden') return <span />;
  if (mode === 'done') {
    return (
      <span className="import-review-check import-review-check--done">
        <MdCheck aria-hidden />
        {doneLabel}
      </span>
    );
  }
  return (
    <span className="import-review-check">
      <input id={id} type="checkbox" checked={checked} onChange={onToggle} required />
      <label htmlFor={id}>
        {label}
        <span className="import-review-required" aria-hidden>
          *
        </span>
      </label>
    </span>
  );
};

const ImportReviewDetailsPanel: FC<ImportReviewDetailsPanelProps> = ({
  details,
  isAdmin,
  draft,
  onDraftChange,
  onDecide,
  onAddUrlRule,
}) => {
  const { t } = useTranslation();
  const reasonId = useId();
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const isPending = details.status === 'PENDING';
  const canReview = isAdmin && isPending;
  const reviewMode = getReviewCheckMode(canReview, details.decisionType);
  const decisionAllowed = canReview && canDecide(details, draft.checked, draft.reason);

  const showInPreview = (path: JsonPath) =>
    setPreviewTarget((current) => ({ path, requestId: (current?.requestId ?? 0) + 1 }));

  const toggleItem = (key: string) => {
    const checked = new Set(draft.checked);
    if (checked.has(key)) checked.delete(key);
    else checked.add(key);
    onDraftChange({ ...draft, checked });
  };

  return (
    <div className="import-review-details">
      <div className="import-review-details__findings">
        <div className="import-review-details__intro">
          <h3 className="import-review-details__heading">{t('importReview.details.title')}</h3>
          <p className="import-review-details__meta">
            <span>{t('importReview.details.serviceName')}</span> {details.serviceName}
          </p>
        </div>

        <section className="import-review-card">
          <div className="import-review-card__header">
            <h4 className="import-review-card__title">{t('importReview.structure.title')}</h4>
            <StructureCheckChip valid={details.structureValid} />
          </div>
          {!details.structureValid && (
            <div className="import-review-card__row">
              <span className="import-review-structure-issue">
                {t('importReview.structure.issue', {
                  issue: t(`importReview.structure.errors.${details.structureError ?? 'INVALID_JSON'}`),
                })}
              </span>
              {details.structureErrorPath.length > 0 && (
                <ShowInPreviewButton onClick={() => showInPreview(details.structureErrorPath)} />
              )}
            </div>
          )}
        </section>

        <FindingSection
          title={t('importReview.urls.title')}
          tooltip={
            <>
              <p>{t('importReview.urls.tooltip')}</p>
              {canReview && <p>{t('importReview.urls.tooltipRequired')}</p>}
            </>
          }
        >
          {details.detectedUrls.length === 0 ? (
            <p className="import-review-card__empty">{t('importReview.urls.none')}</p>
          ) : (
            details.detectedUrls.map((finding, index) => {
              const key = `url-${index}`;
              return (
                <div className="import-review-finding" key={key}>
                  <div className="import-review-finding__line">
                    <span className="import-review-finding__label">{t('importReview.urls.httpMethod')}</span>
                    <span className="import-review-method">{finding.method ?? '—'}</span>
                    <span className="import-review-finding__label">{t('importReview.urls.url')}</span>
                    <span className="import-review-finding__url">{finding.url}</span>
                  </div>
                  <div className="import-review-card__row">
                    <ReviewCheck
                      mode={reviewMode}
                      label={t('importReview.urls.reviewed')}
                      doneLabel={t('importReview.urls.reviewedDone')}
                      checked={draft.checked.has(key)}
                      onToggle={() => toggleItem(key)}
                    />
                    <span className="import-review-finding__actions">
                      <ShowInPreviewButton onClick={() => showInPreview(finding.path)} />
                      {isAdmin && isPending && (
                        <button
                          type="button"
                          className="import-review-button import-review-button--outline"
                          onClick={() => onAddUrlRule(finding.url)}
                        >
                          {t('importReview.urls.addRule')}
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </FindingSection>

        <FindingSection
          title={t('importReview.scripts.title')}
          tooltip={
            <>
              <p>{t('importReview.scripts.tooltip')}</p>
              {canReview && <p>{t('importReview.scripts.tooltipRequired')}</p>}
            </>
          }
        >
          {details.detectedScripts.length === 0 ? (
            <p className="import-review-card__empty">{t('importReview.scripts.none')}</p>
          ) : (
            details.detectedScripts.map((finding, index) => {
              const key = `script-${index}`;
              return (
                <div className="import-review-finding" key={key}>
                  <code className="import-review-finding__script" title={finding.code}>
                    {finding.code}
                  </code>
                  <div className="import-review-card__row">
                    <ReviewCheck
                      mode={reviewMode}
                      label={t('importReview.scripts.reviewed')}
                      doneLabel={t('importReview.scripts.reviewedDone')}
                      checked={draft.checked.has(key)}
                      onToggle={() => toggleItem(key)}
                    />
                    <ShowInPreviewButton onClick={() => showInPreview(finding.path)} />
                  </div>
                </div>
              );
            })
          )}
        </FindingSection>

        {canReview && (
          <section className="import-review-card">
            <label htmlFor={reasonId} className="import-review-card__title">
              {t('importReview.decision.reasonLabel')}
              <span className="import-review-required" aria-hidden>
                *
              </span>
              <InfoTip content={t('importReview.decision.reasonTooltip')} />
            </label>
            <textarea
              id={reasonId}
              className="import-review-reason"
              rows={2}
              value={draft.reason}
              placeholder={t('importReview.decision.reasonPlaceholder') ?? ''}
              onChange={(event) => onDraftChange({ ...draft, reason: event.target.value })}
              required
            />
            <div className="import-review-decision-actions">
              {!decisionAllowed && (
                <span className="import-review-decision-actions__hint">
                  {t('importReview.decision.requirementsHint')}
                </span>
              )}
              <Button appearance="secondary" disabled={!decisionAllowed} onClick={() => onDecide('BLOCKED')}>
                {t('importReview.decision.block')}
              </Button>
              <Button appearance="primary" disabled={!decisionAllowed} onClick={() => onDecide('APPROVED')}>
                {t('importReview.decision.approve')}
              </Button>
            </div>
          </section>
        )}

        {!isPending && (
          <section className="import-review-card import-review-decision">
            <div className="import-review-decision__header">
              <h4 className="import-review-card__title">{t('importReview.decision.title')}</h4>
              <ImportReviewStatusChip status={details.status} />
              {details.decisionType === 'AUTOMATIC' && (
                <span className="import-review-decision__type">{t('importReview.decision.automatic')}</span>
              )}
            </div>
            <h5 className="import-review-decision__label">{t('importReview.decision.reasonLabel')}</h5>
            <p className="import-review-decision__reason">{getDecisionReasonText(details, t)}</p>
            <div className="import-review-decision__footer">
              {details.decisionType === 'MANUAL' && details.decidedByName && (
                <span className="import-review-details__meta">
                  {t('importReview.decision.decidedBy', {
                    name: details.decidedByName,
                    dateTime: formatImportTime(details.decidedAt, t),
                  })}
                </span>
              )}
              {details.status === 'APPROVED' && details.createdServiceId && (
                <Link to={ROUTES.replaceWithId(ROUTES.EDITSERVICE_ROUTE, details.createdServiceId)}>
                  {t('importReview.decision.openDraft')}
                </Link>
              )}
            </div>
          </section>
        )}
      </div>

      <JsonPreviewPanel
        originalJson={details.originalJson}
        target={previewTarget}
        errorPath={details.structureValid ? null : details.structureErrorPath}
      />
    </div>
  );
};

export default ImportReviewDetailsPanel;
