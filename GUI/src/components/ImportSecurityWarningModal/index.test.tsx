import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ImportSecurityWarningModal from './index';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: {},
}));

vi.mock('i18n', () => ({
  default: { t: (key: string) => key },
}));

describe('ImportSecurityWarningModal', () => {
  it('shows the security warning with Confirm and Cancel', () => {
    render(
      <ImportSecurityWarningModal fileNames={['a.json']} isSubmitting={false} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );

    expect(screen.getByText('importReview.submit.warningTitle')).toBeInTheDocument();
    expect(screen.getByText('importReview.submit.warningRisk')).toBeInTheDocument();
    expect(screen.getByText('importReview.submit.warningReview')).toBeInTheDocument();
  });

  it('cancels without submitting', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ImportSecurityWarningModal
        fileNames={['a.json']}
        isSubmitting={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'importReview.submit.cancel' }));

    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('submits on Confirm', async () => {
    const onConfirm = vi.fn();
    render(
      <ImportSecurityWarningModal
        fileNames={['a.json']}
        isSubmitting={false}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'importReview.submit.confirm' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
