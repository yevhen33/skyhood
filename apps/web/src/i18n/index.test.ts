import type * as I18n from '.';
import type * as LanguageStore from '../store/languageStore';
import type * as RuMessages from './messages/ru';
import type * as RuPages from './messages/ru.pages';

// The test setup preloads Russian; a fresh module graph is needed to have a slow chunk.
async function freshModulesWithSlowRussian() {
  let releaseRussian = (): void => {};
  const russianLoaded = new Promise<void>(resolve => {
    releaseRussian = resolve;
  });
  vi.resetModules();
  vi.doMock('./messages/ru', async () => {
    await russianLoaded;
    return vi.importActual<typeof RuMessages>('./messages/ru');
  });
  const i18n = await vi.importActual<typeof I18n>('.');
  const { useLanguageStore } =
    await vi.importActual<typeof LanguageStore>('../store/languageStore');
  return { i18n, useLanguageStore, releaseRussian };
}

afterEach(() => {
  vi.doUnmock('./messages/ru');
  vi.resetModules();
});

describe('changeLanguage', () => {
  it('keeps the last pick when an earlier dictionary arrives after it', async () => {
    const { i18n, useLanguageStore, releaseRussian } = await freshModulesWithSlowRussian();
    useLanguageStore.getState().setLanguage('en');

    const toRussian = i18n.changeLanguage('ru');
    await i18n.changeLanguage('en');
    releaseRussian();
    await toRussian;

    expect(useLanguageStore.getState().language).toBe('en');
  });

  it('switches once the dictionary is loaded', async () => {
    const { i18n, useLanguageStore, releaseRussian } = await freshModulesWithSlowRussian();
    useLanguageStore.getState().setLanguage('en');

    const toRussian = i18n.changeLanguage('ru');
    expect(useLanguageStore.getState().language).toBe('en');
    releaseRussian();
    await toRussian;

    expect(useLanguageStore.getState().language).toBe('ru');
    expect(i18n.messagesFor('ru')).not.toBe(i18n.messagesFor('en'));
  });
});

describe('a dictionary that fails at the start', () => {
  async function startInRussian() {
    let failures = 1;
    vi.resetModules();
    vi.doMock('./messages/ru', () =>
      failures-- > 0
        ? Promise.reject(new Error('chunk 404'))
        : vi.importActual<typeof RuMessages>('./messages/ru')
    );
    const i18n = await vi.importActual<typeof I18n>('.');
    const { useLanguageStore } =
      await vi.importActual<typeof LanguageStore>('../store/languageStore');
    useLanguageStore.getState().setLanguage('ru');
    await expect(i18n.loadMessages('ru')).rejects.toThrow();
    i18n.startInEnglish();
    return { i18n, useLanguageStore };
  }

  it('leaves the app in English, and the language can be picked again', async () => {
    const { i18n, useLanguageStore } = await startInRussian();
    expect(useLanguageStore.getState().language).toBe('en');
    await i18n.changeLanguage('ru');
    expect(useLanguageStore.getState()).toMatchObject({ language: 'ru', unavailable: undefined });
  });

  it('comes by itself with the connection', async () => {
    const { useLanguageStore } = await startInRussian();
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(useLanguageStore.getState().language).toBe('ru'));
  });

  it('does not undo a choice made in the meantime', async () => {
    const { i18n, useLanguageStore } = await startInRussian();
    await i18n.changeLanguage('en');
    window.dispatchEvent(new Event('online'));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(useLanguageStore.getState().language).toBe('en');
  });
});

describe('texts of secondary pages', () => {
  afterEach(() => {
    vi.doUnmock('./messages/ru.pages');
  });

  async function freshModules(loadRussianPages: () => Promise<typeof RuPages>) {
    const load = vi.fn(loadRussianPages);
    vi.resetModules();
    vi.doMock('./messages/ru.pages', load);
    const i18n = await vi.importActual<typeof I18n>('.');
    const { useLanguageStore } =
      await vi.importActual<typeof LanguageStore>('../store/languageStore');
    useLanguageStore.getState().setLanguage('en');
    return { i18n, useLanguageStore, load };
  }

  const actual = () => vi.importActual<typeof RuPages>('./messages/ru.pages');

  it('are not downloaded by a language switch until such a page is opened', async () => {
    const { i18n, load } = await freshModules(actual);
    await i18n.changeLanguage('ru');
    expect(load).not.toHaveBeenCalled();
  });

  it('are loaded before the language switches once such a page was opened', async () => {
    const { i18n, useLanguageStore } = await freshModules(actual);
    await i18n.loadPageMessages('en');
    await i18n.changeLanguage('ru');
    expect(useLanguageStore.getState().language).toBe('ru');
    expect(i18n.loadedPageMessages('ru')?.privacy.title).toBe('Конфиденциальность');
  });

  it('keep the current language when they fail to load, so languages never mix', async () => {
    const { i18n, useLanguageStore } = await freshModules(() =>
      Promise.reject(new Error('chunk 404'))
    );
    await i18n.loadPageMessages('en');
    await expect(i18n.changeLanguage('ru')).rejects.toThrow();
    expect(useLanguageStore.getState().language).toBe('en');
  });
});
