import { useState, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen } from '@testing-library/react';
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
  it('closes with an icon that keeps the name of the button', async () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Chat" closeLabel="Minimize" closeIcon={<svg />}>
        <p>Messages</p>
      </Dialog>
    );
    const button = screen.getByRole('button', { name: 'Minimize' });
    expect(button).not.toHaveTextContent('Minimize');
    await userEvent.click(button);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it.each([false, true])('takes over a page from the server, open: %s', async open => {
    const page = (
      <main>
        <Dialog open={open} onClose={() => {}} title="Settings" closeLabel="Done">
          <p>Units</p>
        </Dialog>
        <p>Page</p>
      </main>
    );
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(page);
    expect(container.innerHTML).toBe('<main><p>Page</p></main>');

    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(container, page, { onRecoverableError }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('dialog', { name: 'Settings' })).toHaveLength(open ? 1 : 0);
    act(() => root.unmount());
    container.remove();
  });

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

  it('stays open when a text selection started inside ends on the backdrop', async () => {
    const { dialog } = await openDialog();
    fireEvent.pointerDown(screen.getByText('Units'));
    fireEvent.click(dialog);
    expect(screen.getByText('Units')).toBeInTheDocument();
  });

  it('when not dismissible, ignores the backdrop and Escape and shows no close button', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Dialog open onClose={onClose} title="Request" dismissible={false}>
        <p>Units</p>
      </Dialog>
    );
    const dialog = screen.getByRole('dialog', { name: 'Request' });
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
    await user.click(dialog);
    // Escape must not close it either: a non-dismissible dialog needs an explicit choice.
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Units')).toBeInTheDocument();
  });

  describe('dragged down by a finger', () => {
    HTMLElement.prototype.setPointerCapture ??= () => {};

    function touch(target: Element, type: string, clientY: number, timeStamp: number) {
      const event = new Event(type, { bubbles: true });
      Object.defineProperties(event, {
        pointerType: { value: 'touch' },
        pointerId: { value: 1 },
        clientY: { value: clientY },
        timeStamp: { value: timeStamp }
      });
      fireEvent(target, event);
    }

    // jsdom has no matchMedia either.
    const stubWideScreen = (isWide: boolean) =>
      vi.stubGlobal('matchMedia', () => ({ matches: isWide }));
    beforeEach(() => stubWideScreen(false));
    afterEach(() => vi.unstubAllGlobals());

    // jsdom has no layout: a 400 px sheet, so 40 px is a short pull.
    async function openSheet() {
      const opened = await openDialog();
      Object.defineProperty(opened.dialog, 'offsetHeight', { value: 400 });
      return opened;
    }

    it('closes after a quick flick', async () => {
      const { dialog } = await openSheet();
      const grip = screen.getByRole('heading', { name: 'Settings' });
      touch(grip, 'pointerdown', 100, 1000);
      touch(grip, 'pointermove', 140, 1040);
      touch(grip, 'pointerup', 140, 1050);
      expect(dialog).not.toHaveAttribute('data-dragging');
      expect(screen.queryByText('Units')).not.toBeInTheDocument();
    });

    it('stays open on a wide screen, where it is a window', async () => {
      stubWideScreen(true);
      await openSheet();
      const title = screen.getByRole('heading', { name: 'Settings' });
      touch(title, 'pointerdown', 100, 1000);
      touch(title, 'pointermove', 140, 1040);
      touch(title, 'pointerup', 140, 1050);
      expect(screen.getByText('Units')).toBeInTheDocument();
    });

    it('stays open when the finger stopped before letting go', async () => {
      await openSheet();
      const grip = screen.getByRole('heading', { name: 'Settings' });
      touch(grip, 'pointerdown', 100, 1000);
      touch(grip, 'pointermove', 140, 1040);
      touch(grip, 'pointerup', 140, 2000);
      expect(screen.getByText('Units')).toBeInTheDocument();
    });
  });

  it('keeps a search above the keyboard, at one height, on phones', () => {
    const onClose = vi.fn();
    const screenPart = Object.assign(new EventTarget(), { offsetTop: 0, height: 700, scale: 1 });
    vi.stubGlobal('visualViewport', screenPart);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const dialog = (open: boolean) => (
      <Dialog open={open} onClose={onClose} title="Cities" closeLabel="Done" hasSearch>
        <input type="search" aria-label="Find" />
      </Dialog>
    );
    const { unmount } = render(dialog(true));
    const { style } = screen.getByRole('dialog');
    expect([style.top, style.height]).toEqual(['16px', '684px']);
    Object.assign(screenPart, { offsetTop: 40, height: 400 }).dispatchEvent(new Event('resize'));
    expect([style.top, style.height]).toEqual(['56px', '384px']);
    // The empty space under short content is not the backdrop.
    const sheet = screen.getByRole('dialog');
    sheet.getBoundingClientRect = () => new DOMRect(0, 56, 390, 384);
    fireEvent.pointerDown(sheet, { clientX: 100, clientY: 300 });
    fireEvent.click(sheet, { clientX: 100, clientY: 300 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(sheet, { clientX: 100, clientY: 20 });
    fireEvent.click(sheet, { clientX: 100, clientY: 20 });
    expect(onClose).toHaveBeenCalledOnce();
    unmount();
    vi.unstubAllGlobals();
  });

  it('covers a phone down to the keyboard, and holds the screen when a field gets the focus', () => {
    vi.useFakeTimers();
    const screenPart = Object.assign(new EventTarget(), { offsetTop: 0, height: 700, scale: 1 });
    vi.stubGlobal('visualViewport', screenPart);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { unmount } = render(
      <Dialog
        open
        onClose={vi.fn()}
        title="Ann"
        hasOwnScroll
        isFullScreenOnPhone
        headerActions={<button type="button">End</button>}>
        <input aria-label="Message" type="text" />
      </Dialog>
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-full-screen');
    expect(dialog.style.height).toBe('700px');
    expect(screen.getByRole('button', { name: 'End' })).toBeInTheDocument();

    const field = screen.getByLabelText('Message');
    field.getBoundingClientRect = () => new DOMRect(0, 640, 300, 44);
    fireEvent.mouseDown(field);
    expect(field.style.translate).toBe('0px -640px');
    vi.runAllTimers();
    expect([field.style.translate, field.style.opacity]).toEqual(['', '']);

    Object.assign(screenPart, { height: 377 }).dispatchEvent(new Event('resize'));
    expect([dialog.style.top, dialog.style.height]).toEqual(['0px', '377px']);

    // A long text in the field can be moved with the finger; elsewhere the page is held.
    expect(fireEvent.touchMove(field, { touches: [{}] })).toBe(false);
    Object.defineProperty(field, 'scrollWidth', { value: 900 });
    expect(fireEvent.touchMove(field, { touches: [{}] })).toBe(true);

    // On its side, the keyboard leaves no room for the header.
    Object.assign(screenPart, { height: 150 }).dispatchEvent(new Event('resize'));
    expect(screen.queryByRole('button', { name: 'End' })).not.toBeInTheDocument();
    Object.assign(screenPart, { height: 375 }).dispatchEvent(new Event('resize'));
    expect(screen.getByRole('button', { name: 'End' })).toBeInTheDocument();
    unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
