import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IdeaForm } from './IdeaForm';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';

afterEach(() => vi.unstubAllGlobals());

describe('IdeaForm', () => {
  it('keeps submit focusable and explains what is missing on submit', async () => {
    const fetchMock = mockFetch({});
    renderWithProviders(<IdeaForm labelledBy="idea-title" />);
    const submit = screen.getByRole('button', { name: 'Send' });
    expect(submit).toBeEnabled();

    await userEvent.click(submit);

    const name = screen.getByLabelText(/full name/i);
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Please enter at least 2 characters');
    expect(screen.getByLabelText(/^your idea/i)).toHaveAccessibleDescription(
      'Please enter at least 5 characters'
    );
    expect(name).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows spaces while typing and sends trimmed values', async () => {
    const fetchMock = mockFetch({ '/api/contact': () => jsonResponse({ ok: true }) });
    renderWithProviders(<IdeaForm labelledBy="idea-title" />);

    await userEvent.type(screen.getByLabelText(/full name/i), ' Ann Lee ');
    await userEvent.type(screen.getByLabelText(/^your idea/i), 'Add hourly forecast');
    expect(screen.getByLabelText(/full name/i)).toHaveValue(' Ann Lee ');

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText(/your idea has been sent/i)).toBeInTheDocument();
    const init = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({
      kind: 'idea',
      name: 'Ann Lee',
      idea: 'Add hourly forecast',
      website: ''
    });
    expect(screen.getByLabelText(/full name/i)).toHaveValue('');
  });

  it('keeps the text and says to come back later when there are too many messages', async () => {
    mockFetch({ '/api/contact': () => jsonResponse({ error: 'too_many' }, 429) });
    renderWithProviders(<IdeaForm labelledBy="idea-title" />);
    await userEvent.type(screen.getByLabelText(/full name/i), 'Ann Lee');
    await userEvent.type(screen.getByLabelText(/^your idea/i), 'Add hourly forecast');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Too many messages for now')).toBeInTheDocument();
    expect(screen.getByLabelText(/^your idea/i)).toHaveValue('Add hourly forecast');
  });

  it('says up front who gets the idea and links to the privacy page', () => {
    renderWithProviders(<IdeaForm labelledBy="idea-title" />);
    expect(screen.getByText(/goes straight to the author/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'privacy page' })).toHaveAttribute('href', '/privacy');
  });
});
