import { useState, type ReactElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from './Dialog.tsx';

function Example(): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} title="Settings" closeLabel="Done">
        <p>Units</p>
      </Dialog>
    </>
  );
}

async function openDialog() {
  const user = userEvent.setup();
  render(<Example />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open' }));
  return { user, dialog: screen.getByRole('dialog', { name: 'Settings' }) };
}

describe('Dialog', () => {
  it('moves focus to the title, so a tap shows no focus outline on the close button', async () => {
    await openDialog();
    expect(screen.getByRole('heading', { name: 'Settings' })).toHaveFocus();
  });

  it('closes with its button', async () => {
    const { user } = await openDialog();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Units')).not.toBeInTheDocument();
  });

  it('closes when the browser asks to cancel, as it does on Escape', async () => {
    const { dialog } = await openDialog();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes for a click on the backdrop but not inside', async () => {
    const { user, dialog } = await openDialog();
    await user.click(screen.getByText('Units'));
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Units')).toBeInTheDocument();
    await user.click(dialog);
    expect(screen.queryByText('Units')).not.toBeInTheDocument();
  });
});
