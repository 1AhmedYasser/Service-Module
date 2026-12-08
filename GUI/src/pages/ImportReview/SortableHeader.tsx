import { SortingState } from '@tanstack/react-table';
import clsx from 'clsx';
import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdExpandLess, MdExpandMore, MdUnfoldMore } from 'react-icons/md';
import { getSortDirection, SortDirection } from 'utils/import-review';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

const SortIcon: FC<{ readonly direction: SortDirection }> = ({ direction }) => {
  if (direction === 'asc') return <MdExpandMore />;
  if (direction === 'desc') return <MdExpandLess />;
  return <MdUnfoldMore />;
};

type SortableHeaderProps = {
  readonly columnId: string;
  readonly label: string;
  readonly sorting: SortingState;
  readonly onSort: (columnId: string) => void;
  readonly colSpan?: number;
  readonly className?: string;
};

const SortableHeader: FC<SortableHeaderProps> = ({ columnId, label, sorting, onSort, colSpan, className }) => {
  const { t } = useTranslation();
  const direction = getSortDirection(sorting, columnId);

  return (
    <th colSpan={colSpan} className={className} aria-sort={direction ? ARIA_SORT[direction] : undefined}>
      <span className="services-table__header">
        <button
          type="button"
          className={clsx('services-table__sort', direction && 'services-table__sort--active')}
          onClick={() => onSort(columnId)}
          aria-label={`${t('importReview.sort')}: ${label}`}
        >
          <SortIcon direction={direction} />
        </button>
        {label}
      </span>
    </th>
  );
};

export default SortableHeader;
