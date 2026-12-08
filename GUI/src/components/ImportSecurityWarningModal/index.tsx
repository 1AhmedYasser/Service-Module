import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdWarning } from 'react-icons/md';

import Button from '../Button';
import Modal from '../Modal';
import './ImportSecurityWarningModal.scss';

type ImportSecurityWarningModalProps = {
  readonly fileNames: readonly string[];
  readonly isSubmitting: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

const ImportSecurityWarningModal: FC<ImportSecurityWarningModalProps> = ({
  fileNames,
  isSubmitting,
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();

  return (
    <Modal
      title={null}
      onClose={() => {
        if (!isSubmitting) onCancel();
      }}
      footer={
        <>
          <Button appearance="secondary" onClick={onCancel} disabled={isSubmitting}>
            {t('importReview.submit.cancel')}
          </Button>
          <Button appearance={isSubmitting ? 'loading' : 'primary'} onClick={onConfirm}>
            {t('importReview.submit.confirm')}
          </Button>
        </>
      }
    >
      <div className="import-security-warning">
        <h2 className="h3 import-security-warning__title">
          <MdWarning className="import-security-warning__icon" aria-hidden />
          {t('importReview.submit.warningTitle')}
        </h2>
        <p>{t('importReview.submit.warningRisk')}</p>
        <p>{t('importReview.submit.warningReview')}</p>
        {fileNames.length > 0 && (
          <p className="import-security-warning__files">
            {t('importReview.submit.selectedFiles', { files: fileNames.join(', ') })}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default ImportSecurityWarningModal;
