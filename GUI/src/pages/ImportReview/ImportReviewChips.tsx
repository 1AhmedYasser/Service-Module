import clsx from 'clsx';
import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCheck, MdClose } from 'react-icons/md';
import { ImportReviewFinding, ImportReviewStatus } from 'types/import-review';

export const ImportReviewStatusChip: FC<{ readonly status: ImportReviewStatus }> = ({ status }) => {
  const { t } = useTranslation();
  return (
    <span className={clsx('import-review-chip', `import-review-chip--${status.toLowerCase()}`)}>
      {t(`importReview.status.${status}`)}
    </span>
  );
};

export const ImportFindingChip: FC<{ readonly finding: ImportReviewFinding }> = ({ finding }) => {
  const { t } = useTranslation();
  return <span className="import-review-chip import-review-chip--finding">{t(`importReview.finding.${finding}`)}</span>;
};

export const StructureCheckChip: FC<{ readonly valid: boolean }> = ({ valid }) => {
  const { t } = useTranslation();
  return (
    <span
      className={clsx(
        'import-structure-chip',
        valid ? 'import-structure-chip--valid' : 'import-structure-chip--invalid',
      )}
    >
      {valid ? <MdCheck aria-hidden /> : <MdClose aria-hidden />}
      {t(valid ? 'importReview.structure.valid' : 'importReview.structure.invalid')}
    </span>
  );
};
