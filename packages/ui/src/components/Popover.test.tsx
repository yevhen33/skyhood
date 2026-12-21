import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Popover } from './Popover.tsx';

function setup() {
  render(
    <>
      <Popover trigger="°C" label="Settings" triggerLabel="Settings: °C">
        <p>Units</p>
        <button type="button">Fahrenheit</button>
      </Popover>
      <button type="button">Next</button>
    </>
  );
  return { user: userEvent.setup(), trigger: screen.getByRole('button', { name: 'Settings: °C' }) };
}

const panel = () => screen.queryByRole('group', { name: 'Settings' });

describe('Popover', () => {
  it('opens and closes with its button', async () => {
    const { user, trigger } = setup();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(panel()).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(trigger);
    expect(panel()).not.toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the button', async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Fahrenheit' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(panel()).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on Escape when focus is outside, as after a click in Safari', async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    trigger.blur();
    await user.keyboard('{Escape}');
    expect(panel()).not.toBeInTheDocument();
  });

  it('stays open for a click inside and closes for one outside', async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.click(screen.getByText('Units'));
    expect(panel()).toBeInTheDocument();
    await user.click(document.body);
    expect(panel()).not.toBeInTheDocument();
  });

  it('closes when focus moves on', async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    expect(panel()).not.toBeInTheDocument();
  });
});
