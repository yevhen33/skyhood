import { act, renderHook } from '@testing-library/react';
import { useKeyboardOpen } from './useKeyboardOpen';

const FULL = 700;
const WITH_KEYBOARD = 400;

/** A phone of 390 by 844, which tells the same size of the screen however it is held. */
function stubPhone(startHeight = FULL) {
  const viewport = Object.assign(new EventTarget(), { height: startHeight, scale: 1 });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('screen', { width: 390, height: 844 });
  vi.stubGlobal('innerWidth', 390);
  return (height: number, width = 390) =>
    act(() => {
      vi.stubGlobal('innerWidth', width);
      viewport.height = height;
      viewport.dispatchEvent(new Event('resize'));
    });
}

function addField(props: { type?: string; readOnly?: boolean } = {}): HTMLInputElement {
  const field = Object.assign(document.createElement('input'), props);
  document.body.append(field);
  return field;
}

const settle = () => act(() => vi.advanceTimersByTime(1000));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useKeyboardOpen', () => {
  it('follows the keyboard, also when it opens again in the same field', () => {
    const resizeTo = stubPhone();
    const field = addField();
    const { result } = renderHook(useKeyboardOpen);
    expect(result.current).toBe(false);

    // At once, before the keyboard has moved anything, and all the way up.
    act(() => field.focus());
    expect(result.current).toBe(true);
    resizeTo(650);
    expect(result.current).toBe(true);
    resizeTo(WITH_KEYBOARD);
    settle();
    expect(result.current).toBe(true);

    // Closed with the button of the phone: the field keeps the focus.
    resizeTo(FULL);
    expect(document.activeElement).toBe(field);
    expect(result.current).toBe(false);
    resizeTo(WITH_KEYBOARD);
    expect(result.current).toBe(true);

    // The menu waits until the keyboard is gone.
    act(() => field.blur());
    expect(result.current).toBe(true);
    resizeTo(FULL);
    settle();
    expect(result.current).toBe(false);
  });

  it('knows a keyboard that was open before it, and one that a turn of the phone closed', () => {
    const resizeTo = stubPhone(WITH_KEYBOARD);
    addField().focus();
    const { result } = renderHook(useKeyboardOpen);
    expect(result.current).toBe(true);
    resizeTo(330, 844);
    expect(result.current).toBe(false);
    resizeTo(160, 844);
    expect(result.current).toBe(true);
  });

  it.each([{ type: 'time' }, { type: 'checkbox' }, { readOnly: true }])(
    'expects no keyboard for a field with %o',
    props => {
      stubPhone();
      const { result } = renderHook(useKeyboardOpen);
      act(() => addField(props).focus());
      expect(result.current).toBe(false);
    }
  );

  it('does not wait for a keyboard that never comes', () => {
    stubPhone();
    const { result } = renderHook(useKeyboardOpen);
    act(() => addField().focus());
    settle();
    expect(result.current).toBe(false);
  });

  it('is over with the field in a low window', () => {
    stubPhone(WITH_KEYBOARD);
    const field = addField();
    const { result } = renderHook(useKeyboardOpen);
    act(() => field.focus());
    settle();
    expect(result.current).toBe(true);
    // Removed with its form: browsers may not tell, but the page gets the focus.
    field.remove();
    const main = document.createElement('main');
    main.tabIndex = -1;
    document.body.append(main);
    act(() => main.focus());
    settle();
    expect(result.current).toBe(false);
  });
});
