import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import FormRenderer from '../components/common/FormRenderer';

describe('FormRenderer accessibility and privacy-preserving tracking', () => {
  const sampleForm = {
    id: 'form_1',
    title: 'Workshop Registration',
    description: 'Test form',
    fields: [
      {
        fieldId: 'full_name',
        type: 'short_text',
        label: 'Full Name',
        required: true,
        placeholder: 'Name',
        options: [],
        validation: {},
        order: 0,
      },
      {
        fieldId: 'email_field',
        type: 'email',
        label: 'Email Address',
        required: true,
        placeholder: 'you@example.com',
        options: [],
        validation: {},
        order: 1,
      },
    ],
    settings: { theme: 'indigo' },
  };

  it('shows accessible required field errors and emits non-PII errorCategory', async () => {
    const mockTracker = {
      trackFieldFocus: vi.fn(),
      trackFieldBlur: vi.fn(),
      trackStart: vi.fn(),
      trackFieldComplete: vi.fn(),
      resetFieldCompletion: vi.fn(),
      trackFieldError: vi.fn(),
      trackSubmitAttempt: vi.fn(),
    };
    const onSubmit = vi.fn();

    render(<FormRenderer form={sampleForm} tracker={mockTracker} onSubmitAnswers={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: /submit form/i }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(/full name/i)).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();

    expect(mockTracker.trackFieldError).toHaveBeenCalledWith('full_name', 'short_text', 'required');
    expect(mockTracker.trackFieldError).toHaveBeenCalledWith('email_field', 'email', 'required');
  });

  it('emits invalid_format on bad email and submits when valid', async () => {
    const mockTracker = {
      trackFieldFocus: vi.fn(),
      trackFieldBlur: vi.fn(),
      trackStart: vi.fn(),
      trackFieldComplete: vi.fn(),
      resetFieldCompletion: vi.fn(),
      trackFieldError: vi.fn(),
      trackSubmitAttempt: vi.fn(),
    };
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<FormRenderer form={sampleForm} tracker={mockTracker} onSubmitAnswers={onSubmit} />);

    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);

    fireEvent.change(nameInput, { target: { value: 'Aarav' } });
    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    fireEvent.blur(emailInput);

    expect(mockTracker.trackFieldError).toHaveBeenCalledWith('email_field', 'email', 'invalid_format');

    fireEvent.change(emailInput, { target: { value: 'aarav@campus.edu' } });
    fireEvent.click(screen.getByRole('button', { name: /submit form/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        full_name: 'Aarav',
        email_field: 'aarav@campus.edu',
      });
    });
  });
});
