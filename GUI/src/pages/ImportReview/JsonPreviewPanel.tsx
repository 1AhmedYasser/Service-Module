import clsx from 'clsx';
import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdContentCopy, MdKeyboardArrowDown, MdKeyboardArrowUp } from 'react-icons/md';
import useToastStore from 'store/toasts.store';
import { JsonPath } from 'types/import-review';
import { buildJsonPreview, findPathLine } from 'utils/json-preview';

export type PreviewTarget = {
  readonly path: JsonPath;
  readonly requestId: number;
};

type JsonPreviewPanelProps = {
  readonly originalJson: string;
  readonly target: PreviewTarget | null;
  readonly errorPath: JsonPath | null;
};

const JsonPreviewPanel: FC<JsonPreviewPanelProps> = ({ originalJson, target, errorPath }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(true);
  const codeRef = useRef<HTMLDivElement>(null);
  const preview = useMemo(() => buildJsonPreview(originalJson), [originalJson]);
  const targetLine = target ? findPathLine(preview, target.path) : null;
  const errorLine = errorPath && errorPath.length > 0 ? findPathLine(preview, errorPath) : null;

  useEffect(() => {
    if (!target) return;
    setIsOpen(true);
  }, [target]);

  useEffect(() => {
    if (!isOpen || targetLine == null) return;
    const container = codeRef.current;
    const line = container?.querySelector<HTMLElement>(`[data-line="${targetLine}"]`);
    if (!container || !line) return;
    container.scrollTo({ top: Math.max(line.offsetTop - container.clientHeight / 3, 0), behavior: 'smooth' });
  }, [isOpen, targetLine, target?.requestId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(originalJson);
      useToastStore.getState().success({ title: t('importReview.preview.copied') });
    } catch (error) {
      console.error(error);
      useToastStore.getState().error({ title: t('importReview.preview.copyFailed') });
    }
  };

  return (
    <section className="import-json-preview" aria-label={t('importReview.preview.title') ?? ''}>
      <div className="import-json-preview__header">
        <h3 className="import-review-details__heading">{t('importReview.preview.title')}</h3>
        <div className="import-json-preview__actions">
          <button
            type="button"
            className="import-review-button import-review-button--outline"
            onClick={() => void copy()}
          >
            <MdContentCopy aria-hidden />
            {t('importReview.preview.copy')}
          </button>
          <button
            type="button"
            className="import-review-icon-button"
            aria-expanded={isOpen}
            aria-label={t(isOpen ? 'importReview.preview.hide' : 'importReview.preview.show') ?? ''}
            onClick={() => setIsOpen((open) => !open)}
          >
            {isOpen ? <MdKeyboardArrowUp /> : <MdKeyboardArrowDown />}
          </button>
        </div>
      </div>
      {isOpen && (
        <div className="import-json-preview__code" ref={codeRef} tabIndex={0}>
          <pre>
            {preview.lines.map((text, index) => {
              const lineNumber = index + 1;
              return (
                <div
                  key={lineNumber}
                  data-line={lineNumber}
                  className={clsx(
                    'import-json-preview__line',
                    lineNumber === targetLine && 'import-json-preview__line--target',
                    lineNumber === errorLine && 'import-json-preview__line--error',
                  )}
                >
                  <span className="import-json-preview__number" aria-hidden>
                    {lineNumber}
                  </span>
                  <code>{text}</code>
                </div>
              );
            })}
          </pre>
        </div>
      )}
    </section>
  );
};

export default JsonPreviewPanel;
