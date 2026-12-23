import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FeedbackForm } from './FeedbackForm';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';
import { act } from '@testing-library/react';
import { useLanguageStore } from '../../store/languageStore';

afterEach(() => vi.unstubAllGlobals());

async function fillValidForm() {
  await userEvent.type(screen.getByLabelText(/full name/i), 'Yevhen');
  await userEvent.type(screen.getByLabelText(/email/i), 'test@example.com');
  await userEvent.click(screen.getByRole('radio', { name: 'Good' }));
  await userEvent.type(screen.getByLabelText(/your message/i), 'Great forecast, thanks!');
  await userEvent.click(screen.getByRole('checkbox', { name: /privacy policy/i }));
}

describe('FeedbackForm', () => {
  it('shows accessible validation errors for an empty form', async () => {
    const fetchMock = mockFetch({});
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    const name = screen.getByLabelText(/full name/i);
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Please enter at least 2 characters');
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Please choose a rating')).toBeInTheDocument();
    expect(screen.getByText('You need to accept the privacy policy')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(name).toHaveFocus();
  });

  it('validates the email format and the optional message length', async () => {
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);

    await userEvent.type(screen.getByLabelText(/email/i), 'not-an-email');
    await userEvent.type(screen.getByLabelText(/your message/i), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Message should be at least 10 characters')).toBeInTheDocument();
  });

  it('sends a valid submission, trims values and resets the form', async () => {
    const fetchMock = mockFetch({ '/api/contact': () => jsonResponse({ ok: true }) });
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
    await fillValidForm();
    await userEvent.type(screen.getByLabelText(/full name/i), '  ');

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
    const init = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({
      kind: 'feedback',
      name: 'Yevhen',
      email: 'test@example.com',
      rating: 'good',
      message: 'Great forecast, thanks!',
      terms: true,
      website: ''
    });
    expect(screen.getByLabelText(/full name/i)).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Good' })).not.toBeChecked();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  describe('the hidden field against bots', () => {
    function trap(): HTMLInputElement {
      const input = document.querySelector<HTMLInputElement>('input[name="leave-empty"]');
      if (!input) throw new Error('The hidden field is missing');
      return input;
    }

    async function sentTrapValue() {
      const fetchMock = mockFetch({ '/api/contact': () => jsonResponse({ ok: true }) });
      renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
      await fillValidForm();
      return async () => {
        await userEvent.click(screen.getByRole('button', { name: 'Send' }));
        await screen.findByText(/thank you/i);
        const init = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0]?.[1];
        return (JSON.parse(String(init?.body)) as { website: string }).website;
      };
    }

    it('comes last, so that autofill does not take it for the email', () => {
      renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
      expect([...(trap().form?.elements ?? [])].at(-1)).toBe(trap());
    });

    it('sends what a bot typed', async () => {
      const send = await sentTrapValue();
      trap().value = 'https://spam.example';
      expect(await send()).toBe('https://spam.example');
    });

    it('ignores what the browser filled in', async () => {
      const send = await sentTrapValue();
      const input = trap();
      input.value = 'test@example.com';
      vi.spyOn(input, 'matches').mockImplementation(selector => selector === ':autofill');
      expect(await send()).toBe('');
    });
  });

  it('shows progress and blocks a second submit while sending', async () => {
    let answer: (response: Response) => void = () => {};
    mockFetch({ '/api/contact': () => new Promise<Response>(resolve => (answer = resolve)) });
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
    await fillValidForm();

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Sending…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    answer(jsonResponse({ ok: true }));
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
  });

  it('keeps what was typed when sending fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch({ '/api/contact': () => jsonResponse({ error: 'send_failed' }, 502) });
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
    await fillValidForm();

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText(/couldn't send your message/i)).toBeInTheDocument();
    expect(screen.queryByText(/thank you/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/your message/i)).toHaveValue('Great forecast, thanks!');
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
  });

  it('translates validation errors already on screen when the language changes', async () => {
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByText('Email is required')).toBeInTheDocument();

    act(() => useLanguageStore.setState({ language: 'ru' }));

    expect(screen.getByText('Укажите email')).toBeInTheDocument();
    expect(screen.getByLabelText(/имя и фамилия/i)).toHaveAccessibleDescription(
      'Введите не меньше 2 символов'
    );
    expect(screen.getByRole('button', { name: 'Отправить' })).toBeInTheDocument();
  });

  it('links the consent checkbox to our own privacy page', () => {
    renderWithProviders(<FeedbackForm labelledBy="feedback-title" />);
    expect(screen.getByRole('link', { name: 'privacy policy' })).toHaveAttribute(
      'href',
      '/privacy'
    );
  });
});
