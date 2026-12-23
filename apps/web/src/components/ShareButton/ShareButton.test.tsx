import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShareButton } from './ShareButton';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

const KYIV = { id: 703448, name: 'Kyiv' };
const CITY_URL = `${window.location.origin}/search/703448`;

function stubNavigator(stubs: { share?: () => Promise<void>; writeText?: () => Promise<void> }) {
  const share = vi.fn(stubs.share ?? (() => Promise.resolve()));
  const writeText = vi.fn(stubs.writeText ?? (() => Promise.resolve()));
  vi.stubGlobal('navigator', {
    language: 'en',
    clipboard: { writeText },
    ...(stubs.share && { share })
  });
  return { share, writeText };
}

async function clickShare(place: { id?: number; name: string }) {
  renderWithProviders(<ShareButton place={place} />);
  // Without setup(), which would put its own clipboard in place of the stub.
  await userEvent.click(screen.getByRole('button', { name: 'Share' }));
}

afterEach(() => vi.unstubAllGlobals());

describe('ShareButton', () => {
  it('opens the share sheet with the page of the city', async () => {
    const { share, writeText } = stubNavigator({ share: () => Promise.resolve() });
    await clickShare(KYIV);
    expect(share).toHaveBeenCalledWith({ title: 'Weather in Kyiv', url: CITY_URL });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('never tells where the person is', async () => {
    const { share } = stubNavigator({ share: () => Promise.resolve() });
    await clickShare({ name: 'Small Village' });
    expect(share).toHaveBeenCalledWith({ title: 'Skyhood', url: `${window.location.origin}/` });
  });

  it('puts the language of the sender into the link', async () => {
    useLanguageStore.setState({ language: 'uk' });
    const { share } = stubNavigator({ share: () => Promise.resolve() });
    renderWithProviders(
      <>
        <ShareButton place={KYIV} />
        <ShareButton place={{ name: 'Small Village' }} />
      </>
    );
    for (const button of screen.getAllByRole('button')) await userEvent.click(button);
    expect(share).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ url: `${window.location.origin}/uk/search/703448` })
    );
    expect(share).toHaveBeenNthCalledWith(2, {
      title: 'Skyhood',
      url: `${window.location.origin}/uk`
    });
  });

  it('copies the link where there is no share sheet', async () => {
    const { writeText } = stubNavigator({});
    await clickShare(KYIV);
    expect(writeText).toHaveBeenCalledWith(CITY_URL);
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
  });

  it.each([
    ['is closed', 'AbortError'],
    ['is already open', 'InvalidStateError']
  ])('does nothing more when the share sheet %s', async (_case, errorName) => {
    const { writeText } = stubNavigator({
      share: () => Promise.reject(new DOMException('Not shared', errorName))
    });
    await clickShare(KYIV);
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('copies the link when the share sheet fails, and says when that fails too', async () => {
    stubNavigator({
      share: () => Promise.reject(new DOMException('No', 'NotAllowedError')),
      writeText: () => Promise.reject(new DOMException('No', 'NotAllowedError'))
    });
    await clickShare(KYIV);
    expect(await screen.findByText("Couldn't copy the link")).toBeInTheDocument();
  });
});
