import { useChatStore } from './chatStore';
import { useChatPrefsStore, CHAT_PREFS_STORAGE_KEY } from './chatPrefsStore';

/**
 * The chat's core promise (#76, #322): message and photo content is never stored. It lives only in
 * the tab's memory and is gone when the chat closes. Content never reaches the server either: it
 * travels peer-to-peer over the WebRTC data channel, and Realtime carries only connection setup
 * (proven by the chat_requests / chat_signalling pgTAP tests). These tests guard the browser-side
 * surfaces — localStorage, sessionStorage, IndexedDB — and that the store keeps no history.
 */

function fakeChannel() {
  return {
    sendText: vi.fn(),
    sendTyping: vi.fn(),
    sendPhoto: vi.fn(() => Promise.resolve(true)),
    sendSeen: vi.fn(),
    end: vi.fn(),
    close: vi.fn()
  };
}

function allWebStorage(): string {
  const read = (store: Storage): string => {
    let dump = '';
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key) dump += key + '=' + (store.getItem(key) ?? '') + '\n';
    }
    return dump;
  };
  return read(localStorage) + read(sessionStorage);
}

describe('chat keeps no message or photo content in storage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    useChatStore.getState().reset();
  });

  it('writes no sent or received text to web storage', () => {
    const store = useChatStore.getState();
    store.attachChannel(fakeChannel());
    store.receiveMessage('incoming-secret-7f3a');
    store.sendMessage('outgoing-secret-9b2c');

    const dump = allWebStorage();
    expect(dump).not.toContain('incoming-secret-7f3a');
    expect(dump).not.toContain('outgoing-secret-9b2c');
  });

  it('persists only the relay preference, never any conversation', () => {
    useChatPrefsStore.getState().setRelayOnly(true);
    const raw = localStorage.getItem(CHAT_PREFS_STORAGE_KEY) ?? '';
    expect(raw).toContain('relayOnly');
    expect(raw).not.toMatch(/message|photo|\btext\b/i);
  });

  it('opens no IndexedDB database', async () => {
    if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') return;
    const store = useChatStore.getState();
    store.attachChannel(fakeChannel());
    store.receiveMessage('indexed-secret-abcd');
    const databases = await indexedDB.databases();
    expect(databases).toHaveLength(0);
  });

  it('forgets the whole conversation and frees photo URLs when the chat closes', () => {
    const store = useChatStore.getState();
    store.attachChannel(fakeChannel());
    store.receiveMessage('bye-secret');
    store.receivePhoto(new Blob(['x'], { type: 'image/jpeg' }));
    useChatStore.setState({ connectedWith: 'friend-1' });

    store.closeConnected();
    expect(useChatStore.getState().messages).toHaveLength(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
    expect(allWebStorage()).not.toContain('bye-secret');
  });
});
