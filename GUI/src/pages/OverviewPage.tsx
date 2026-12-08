import withAuthorization, { ROLES } from 'hoc/with-authorization';
import React, { ChangeEvent, useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { submitServicesForReview } from 'services/import-review';
import useServiceListStore from 'store/services.store';
import useToastStore from 'store/toasts.store';
import { getImportSubmitToast } from 'utils/import-review';
import { ImportTooLargeError, MAX_IMPORT_SIZE_BYTES, prepareImportSubmission } from 'utils/service-import';

import { Button, ExportServicesModal, Track } from '../components';
import ImportSecurityWarningModal from '../components/ImportSecurityWarningModal';
import ServicesTable from '../components/ServicesTable';
import { ROUTES } from '../resources/routes-constants';

const OverviewPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isSubmittingImport, setIsSubmittingImport] = useState(false);

  const triggerFileInput = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  const selectImportFiles = (event: ChangeEvent<HTMLInputElement>) => {
    setSelectedFiles(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const cancelImport = () => setSelectedFiles([]);

  const submitImport = async () => {
    setIsSubmittingImport(true);
    try {
      const services = await prepareImportSubmission(selectedFiles);
      const submitted = await submitServicesForReview(services);
      const { type, title, summary } = getImportSubmitToast(submitted, t);
      useToastStore.getState().open({
        type,
        title,
        message: (
          <>
            {summary && <div>{summary}</div>}
            <Link to={ROUTES.IMPORT_REVIEW_ROUTE}>{t('importReview.submit.viewImportReview')}</Link>
          </>
        ),
      });
      setSelectedFiles([]);
      if (submitted.some((review) => review.status === 'APPROVED')) {
        const store = useServiceListStore.getState();
        store
          .loadServicesList(store.servicesPagination, store.servicesSorting, store.servicesFilters)
          .catch(console.error);
      }
    } catch (error) {
      console.error('Error submitting services for import review:', error);
      useToastStore.getState().error({
        title: t('importReview.submit.failed'),
        message:
          error instanceof ImportTooLargeError
            ? t('importReview.submit.tooLarge', { size: MAX_IMPORT_SIZE_BYTES / (1024 * 1024) })
            : null,
      });
      setSelectedFiles([]);
    } finally {
      setIsSubmittingImport(false);
    }
  };

  return (
    <div className="overview-page">
      <Track justify="between">
        <h1>{t('overview.services')}</h1>
        <Track gap={12}>
          <input
            type="file"
            ref={fileInputRef}
            onChange={selectImportFiles}
            accept=".json"
            style={{ display: 'none' }}
            multiple
          />
          <Button onClick={triggerFileInput} appearance="outline" style={{ padding: '8px 20px' }}>
            {t('overview.importMany')}
          </Button>
          <Button onClick={() => setIsExportModalVisible(true)} appearance="outline" style={{ padding: '8px 20px' }}>
            {t('overview.exportMany')}
          </Button>
          <Button onClick={() => navigate(ROUTES.NEWSERVICE_ROUTE)} style={{ padding: '8px 20px' }}>
            {t('overview.create')}
          </Button>
        </Track>
      </Track>
      <ServicesTable />
      <ExportServicesModal isVisible={isExportModalVisible} onClose={() => setIsExportModalVisible(false)} />
      {selectedFiles.length > 0 && (
        <ImportSecurityWarningModal
          fileNames={selectedFiles.map((file) => file.name)}
          isSubmitting={isSubmittingImport}
          onConfirm={() => void submitImport()}
          onCancel={cancelImport}
        />
      )}
    </div>
  );
};

const AuthorizedOverviewPage = withAuthorization(OverviewPage, [ROLES.ROLE_ADMINISTRATOR, ROLES.ROLE_SERVICE_MANAGER]);
export default AuthorizedOverviewPage;
