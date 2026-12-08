import { isAxiosError } from 'axios';
import clsx from 'clsx';
import { Button, FormInput, Modal } from 'components';
import { FC, FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createImportUrlRule } from 'services/import-review';
import useToastStore from 'store/toasts.store';
import { ImportUrlRuleType } from 'types/import-review';

type AddUrlRuleModalProps = {
  readonly initialUrl?: string;
  readonly onClose: () => void;
  readonly onSaved: () => void;
};

const RULE_TYPES: ImportUrlRuleType[] = ['ALLOWED', 'BLOCKED'];

const AddUrlRuleModal: FC<AddUrlRuleModalProps> = ({ initialUrl = '', onClose, onSaved }) => {
  const { t } = useTranslation();
  const [url, setUrl] = useState(initialUrl);
  const [ruleType, setRuleType] = useState<ImportUrlRuleType>('ALLOWED');
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const canSave = url.trim() !== '' && reason.trim() !== '' && !isSaving;

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSave) return;
    setIsSaving(true);
    try {
      await createImportUrlRule(url, ruleType, reason);
      useToastStore.getState().success({ title: t('urlRules.toast.saved') });
      onSaved();
      onClose();
    } catch (error) {
      console.error(error);
      const isDuplicate = isAxiosError(error) && error.response?.status === 409;
      useToastStore
        .getState()
        .error({ title: t(isDuplicate ? 'urlRules.toast.duplicate' : 'urlRules.toast.saveFailed') });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      title={t('urlRules.modal.title')}
      onClose={onClose}
      footer={
        <>
          <Button appearance="secondary" onClick={onClose} disabled={isSaving}>
            {t('urlRules.modal.cancel')}
          </Button>
          <Button appearance={isSaving ? 'loading' : 'primary'} disabled={!canSave} onClick={() => void save()}>
            {t('urlRules.modal.save')}
          </Button>
        </>
      }
    >
      <form className="url-rule-form" onSubmit={(event) => void save(event)}>
        <FormInput
          name="url"
          label={t('urlRules.modal.exactUrl')}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          autoFocus={!initialUrl}
          required
        />
        <p className="url-rule-form__hint">{t('urlRules.modal.exactUrlHint')}</p>
        <fieldset className="url-rule-form__types">
          <legend>{t('urlRules.modal.rule')}</legend>
          <div className="url-rule-form__type-buttons" role="radiogroup" aria-label={t('urlRules.modal.rule') ?? ''}>
            {RULE_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={ruleType === type}
                className={clsx('url-rule-form__type', ruleType === type && 'url-rule-form__type--selected')}
                onClick={() => setRuleType(type)}
              >
                {t(`urlRules.types.${type}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <FormInput
          name="reason"
          label={t('urlRules.modal.reason')}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          autoFocus={!!initialUrl}
          required
        />
      </form>
    </Modal>
  );
};

export default AddUrlRuleModal;
