import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RadioPills } from './RadioPills.tsx';

const OPTIONS = [
  { value: 'good', label: 'Good' },
  { value: 'bad', label: 'Bad' }
];

describe('RadioPills', () => {
  it('starts without an answer and takes one, also with the arrow keys', async () => {
    const onChange = vi.fn();
    render(
      <RadioPills label="Rating" options={OPTIONS} inputProps={{ name: 'rating', onChange }} />
    );
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'Good' }));
    expect(onChange).toHaveBeenCalledOnce();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Bad' })).toBeChecked();
  });

  it('starts on the default value when there is one', () => {
    render(
      <RadioPills
        label="Rating"
        options={OPTIONS}
        defaultValue="bad"
        inputProps={{ name: 'rating' }}
      />
    );
    expect(screen.getByRole('radio', { name: 'Bad' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Good' })).not.toBeChecked();
  });

  it('ties the error to the group and to its radio buttons', () => {
    render(
      <RadioPills
        label="Rating"
        required
        options={OPTIONS}
        error="Choose one"
        inputProps={{ name: 'rating' }}
      />
    );
    const group = screen.getByRole('radiogroup', { name: 'Rating' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('Choose one');
    expect(screen.getByRole('radio', { name: 'Good' })).toHaveAccessibleDescription('Choose one');
  });
});
