import { act, render, screen } from '@testing-library/react';
import { useLanguageStore } from '../store/languageStore';
import * as i18n from '.';
import { enPages } from './messages/en.pages';
import { ukPages } from './messages/uk.pages';
import { usePageT } from './pages';

vi.mock('.', { spy: true });

function Title() {
  return <p>{usePageT().about.title}</p>;
}

it('stands in with English, tries again with the connection, and then changes everywhere', async () => {
  let texts: i18n.PageMessages | undefined;
  vi.mocked(i18n.loadedPageMessages).mockImplementation(() => texts);
  vi.mocked(i18n.loadPageMessages).mockRejectedValue(new Error('offline'));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  useLanguageStore.setState({ language: 'uk' });
  render(
    <>
      <Title />
      <Title />
    </>
  );
  await act(async () => {});
  expect(screen.getAllByText(enPages.about.title)).toHaveLength(2);

  vi.mocked(i18n.loadPageMessages).mockImplementation(async () => {
    texts = ukPages;
  });
  await act(async () => void window.dispatchEvent(new Event('online')));
  expect(screen.getAllByText(ukPages.about.title)).toHaveLength(2);
});
