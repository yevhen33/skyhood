import { act, renderHook } from '@testing-library/react';
import { useKeyboardOpen } from './useKeyboardOpen';

/** As a phone does it: the visible part gets smaller, the page may not know. */
function stubViewport() {
  const viewport = Object.assign(new EventTarget(), { height: 800, scale: 1 });
  vi.stubGlobal('visualViewport', viewport);
  return (height: number) =>
    act(() => {
      viewport.height = height;
      viewport.dispatchEvent(new Event('resize'));
    });
}

function addField(type = 'text'): HTMLInputElement {
  const field = document.createElement('input');
  field.type = type;
  document.body.append(field);
  return field;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('useKeyboardOpen', () => {
  it('follows the keyboard, also when it opens again in the same field', () => {
    const resizeTo = stubViewport();
    const field = addField();
    const { result } = renderHook(useKeyboardOpen);
    expect(result.current).toBe(false);

    // At once, before the keyboard has moved anything.
    act(() => field.focus());
    expect(result.current).toBe(true);
    resizeTo(450);
    expect(result.current).toBe(true);

    // Closed with the button of the phone: the field keeps the focus.
    resizeTo(800);
    expect(document.activeElement).toBe(field);
    expect(result.current).toBe(false);
    resizeTo(450);
    expect(result.current).toBe(true);

    // The menu waits until the keyboard is gone.
    act(() => field.blur());
    expect(result.current).toBe(true);
    resizeTo(800);
    expect(result.current).toBe(false);
  });

  it('is not fooled by the bars of the browser, a switch or another field', () => {
    const resizeTo = stubViewport();
    const [first, second, box] = [addField(), addField(), addField('checkbox')];
    const { result } = renderHook(useKeyboardOpen);
    resizeTo(720);
    act(() => box.focus());
    expect(result.current).toBe(false);
    act(() => first.focus());
    act(() => second.focus());
    expect(result.current).toBe(true);
    // A computer has no keyboard on the screen.
    act(() => second.blur());
    expect(result.current).toBe(false);
  });
});
