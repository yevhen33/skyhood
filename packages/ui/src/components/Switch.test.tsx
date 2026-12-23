import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from './Switch.tsx';

it('has its name and is turned on with the keyboard', async () => {
  render(
    <>
      <span id="name">Storms</span>
      <Switch aria-labelledby="name" />
    </>
  );
  const control = screen.getByRole('switch', { name: 'Storms' });
  expect(control).not.toBeChecked();
  await userEvent.tab();
  await userEvent.keyboard(' ');
  expect(control).toBeChecked();
});
