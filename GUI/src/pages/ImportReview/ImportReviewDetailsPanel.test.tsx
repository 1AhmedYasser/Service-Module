import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ImportReviewDetails } from 'types/import-review';
import { EMPTY_REVIEW_DRAFT, ReviewDraft } from 'utils/import-review';
import { describe, expect, it, vi } from 'vitest';

import ImportReviewDetailsPanel from './ImportReviewDetailsPanel';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
  }),
  initReactI18next: {},
}));

vi.mock('i18n', () => ({
  default: { t: (key: string) => key },
}));

const pendingReview: ImportReviewDetails = {
  reviewId: 'r1',
  serviceName: 'Address check',
  createdAt: '2026-11-30T15:42:00Z',
  status: 'PENDING',
  originalJson: JSON.stringify({
    nodes: [{ data: { endpoint: { url: 'https://ekilex.ee/api/form', methodType: 'GET' } } }, { code: 'return 1;' }],
    edges: [],
  }),
  structureValid: true,
  structureError: null,
  structureErrorPath: [],
  detectedUrls: [{ method: 'GET', url: 'https://ekilex.ee/api/form', path: ['nodes', '0', 'data', 'endpoint', 'url'] }],
  detectedScripts: [{ code: 'return 1;', path: ['nodes', '1', 'code'] }],
  decisionType: null,
  decisionCode: null,
  decisionReason: null,
  decisionUrls: [],
  decidedByName: null,
  decidedAt: null,
  submittedByName: 'Designer',
  createdServiceId: null,
};

const Harness = ({
  details,
  isAdmin,
  onDecide = vi.fn(),
  onAddUrlRule = vi.fn(),
}: {
  details: ImportReviewDetails;
  isAdmin: boolean;
  onDecide?: (decision: 'APPROVED' | 'BLOCKED') => void;
  onAddUrlRule?: (url: string) => void;
}) => {
  const [draft, setDraft] = useState<ReviewDraft>(EMPTY_REVIEW_DRAFT);
  return (
    <MemoryRouter>
      <ImportReviewDetailsPanel
        details={details}
        isAdmin={isAdmin}
        draft={draft}
        onDraftChange={setDraft}
        onDecide={onDecide}
        onAddUrlRule={onAddUrlRule}
      />
    </MemoryRouter>
  );
};

describe('ImportReviewDetailsPanel', () => {
  it('enables Confirm and Block only after every finding is checked and a reason is entered', async () => {
    const onDecide = vi.fn();
    render(<Harness details={pendingReview} isAdmin onDecide={onDecide} />);
    const confirm = screen.getByRole('button', { name: 'importReview.decision.approve' });
    const block = screen.getByRole('button', { name: 'importReview.decision.block' });

    expect(confirm).toBeDisabled();
    expect(block).toBeDisabled();

    await userEvent.click(screen.getByLabelText(/importReview.urls.reviewed/));
    await userEvent.type(screen.getByPlaceholderText('importReview.decision.reasonPlaceholder'), 'Checked');
    expect(confirm).toBeDisabled();

    await userEvent.click(screen.getByLabelText(/importReview.scripts.reviewed/));
    expect(confirm).toBeEnabled();
    expect(block).toBeEnabled();

    await userEvent.click(block);
    expect(onDecide).toHaveBeenCalledWith('BLOCKED');
  });

  it('opens the URL rule modal with the finding URL', async () => {
    const onAddUrlRule = vi.fn();
    render(<Harness details={pendingReview} isAdmin onAddUrlRule={onAddUrlRule} />);

    await userEvent.click(screen.getByRole('button', { name: 'importReview.urls.addRule' }));

    expect(onAddUrlRule).toHaveBeenCalledWith('https://ekilex.ee/api/form');
  });

  it('shows designers the findings without review checkboxes or decision actions', () => {
    render(<Harness details={pendingReview} isAdmin={false} />);

    expect(screen.getByText('https://ekilex.ee/api/form')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'importReview.decision.approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'importReview.urls.addRule' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'importReview.showInPreview' })).toHaveLength(2);
  });

  it('shows a final decision and its reason read-only, even to administrators', () => {
    render(
      <Harness
        isAdmin
        details={{
          ...pendingReview,
          status: 'APPROVED',
          decisionType: 'MANUAL',
          decisionReason: 'All detected URLs and the script have been reviewed.',
          decidedByName: 'Admin',
          decidedAt: '2026-11-30T16:00:00Z',
          createdServiceId: 'svc-1',
        }}
      />,
    );

    expect(screen.getByText('All detected URLs and the script have been reviewed.')).toBeInTheDocument();
    expect(screen.getByText('importReview.urls.reviewedDone')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'importReview.decision.openDraft' })).toHaveAttribute(
      'href',
      '/edit/svc-1',
    );
  });

  it('shows the automatic block explanation with the matching URLs', () => {
    render(
      <Harness
        isAdmin
        details={{
          ...pendingReview,
          status: 'BLOCKED',
          decisionType: 'AUTOMATIC',
          decisionCode: 'AUTO_BLOCKED',
          decisionUrls: ['https://ekilex.ee/api/form'],
        }}
      />,
    );

    expect(
      screen.getByText('importReview.automaticReason.AUTO_BLOCKED {"urls":"https://ekilex.ee/api/form"}'),
    ).toBeInTheDocument();
    expect(screen.queryByText('importReview.urls.reviewedDone')).not.toBeInTheDocument();
  });

  it('shows an invalid structure with its issue', () => {
    render(
      <Harness
        isAdmin
        details={{
          ...pendingReview,
          structureValid: false,
          structureError: 'UNKNOWN_NODE_TYPE',
          structureErrorPath: ['nodes', '0'],
        }}
      />,
    );

    expect(screen.getByText('importReview.structure.invalid')).toBeInTheDocument();
    expect(screen.getByText(/importReview.structure.errors.UNKNOWN_NODE_TYPE/)).toBeInTheDocument();
  });
});
