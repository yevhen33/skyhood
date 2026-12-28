import { act, fireEvent, render, screen } from '@testing-library/react';
import UndoToast from './UndoToast';
import { usePlacesStore, type SavedPlace } from '../../store/placesStore';
import { kyivPlace } from '../../test/fixtures';

const kyiv: SavedPlace = { ...kyivPlace, id: 703448 };

function removeKyiv() {
  act(() => {
    usePlacesStore.getState().toggleFavorite(kyiv);
    usePlacesStore.getState().removeFavorite(kyiv.id);
  });
}

describe('UndoToast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    act(() => usePlacesStore.setState({ favorites: [], lastRemoved: null, refused: null }));
  });

  it('says that the list is full, and goes away by itself', () => {
    render(<UndoToast />);
    act(() => {
      for (let id = 1; id <= 12; id++) usePlacesStore.getState().toggleFavorite({ ...kyiv, id });
      usePlacesStore.getState().toggleFavorite({ ...kyiv, id: 13 });
    });
    expect(screen.getByRole('status')).toHaveTextContent('You already have 12 favorite cities.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('goes away after ten seconds', () => {
    render(<UndoToast />);
    removeKyiv();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('waits while it is focused, then gives the full time again', () => {
    render(<UndoToast />);
    removeKyiv();
    const undo = screen.getByRole('button', { name: 'Undo' });
    act(() => undo.focus());
    act(() => vi.advanceTimersByTime(30_000));
    expect(undo).toBeInTheDocument();

    act(() => undo.blur());
    act(() => vi.advanceTimersByTime(9_000));
    expect(undo).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1_000));
    expect(undo).not.toBeInTheDocument();
  });

  it('starts a new timer after Undo was clicked', () => {
    render(<UndoToast />);
    removeKyiv();
    const undo = screen.getByRole('button', { name: 'Undo' });
    fireEvent.pointerEnter(undo.parentElement as HTMLElement);
    act(() => undo.focus());
    fireEvent.click(undo);
    expect(undo).not.toBeInTheDocument();

    act(() => usePlacesStore.getState().removeFavorite(kyiv.id));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('waits while the pointer is on it', () => {
    render(<UndoToast />);
    removeKyiv();
    const undo = screen.getByRole('button', { name: 'Undo' });
    fireEvent.pointerEnter(undo.parentElement as HTMLElement);
    act(() => vi.advanceTimersByTime(30_000));
    expect(undo).toBeInTheDocument();
  });
});
