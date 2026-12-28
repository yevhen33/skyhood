import { render, screen } from '@testing-library/react';
import { Select, TextArea, TextField } from './TextField.tsx';

describe('TextField', () => {
  it('connects the label, hint and error to the input', () => {
    render(
      <TextField label="Email" hint="Only for a reply" error="Enter a valid email" required />
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toBeRequired();
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Only for a reply Enter a valid email');
  });

  it('is valid and has no description by default', () => {
    render(<TextField label="Name" />);
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('keeps a description set by the caller', () => {
    render(
      <>
        <p id="note">Goes to the author</p>
        <TextArea label="Message" hint="Optional" aria-describedby="note" />
      </>
    );
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveAccessibleDescription(
      'Goes to the author Optional'
    );
  });

  it('wraps a native list', () => {
    render(
      <Select label="Where" hint="Your cities" defaultValue="b">
        <option value="a">Kyiv</option>
        <option value="b">Lviv</option>
      </Select>
    );
    const select = screen.getByRole('combobox', { name: 'Where' });
    expect(select).toHaveDisplayValue('Lviv');
    expect(select).toHaveAccessibleDescription('Your cities');
    // The arrow is only a picture: a click on it reaches the list below.
    expect(select.nextElementSibling).toHaveClass('pointer-events-none');
  });
});
