import { enPages } from '../i18n/messages/en.pages';
import { ruPages } from '../i18n/messages/ru.pages';
import { ukPages } from '../i18n/messages/uk.pages';
import {
  createCodeExchange,
  extractFingerprint,
  SAFETY_EMOJI,
  type CodeStep,
  type Fingerprints
} from './safetyCode';

const sdp = (fingerprint: string) =>
  `v=0\r\na=group:BUNDLE 0\r\na=fingerprint:sha-256 ${fingerprint}\r\na=setup:actpass\r\n`;

const FP_A = 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99';
const FP_B = '11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00';
const ENDS: Fingerprints = { caller: 'AA', callee: 'BB' };

function side(role: 'caller' | 'callee', fingerprints = ENDS) {
  const sent: CodeStep[] = [];
  const onCode = vi.fn();
  const onBroken = vi.fn();
  const exchange = createCodeExchange({
    role,
    fingerprints,
    send: step => sent.push(step),
    onCode,
    onBroken
  });
  /** The step this side sends next. */
  const next = async (step: CodeStep['step']): Promise<CodeStep> =>
    vi.waitFor(() => {
      const found = sent.find(item => item.step === step);
      if (!found) throw new Error(`no ${step} yet`);
      return found;
    });
  return { exchange, sent, onCode, onBroken, next };
}

async function run(caller: ReturnType<typeof side>, callee: ReturnType<typeof side>) {
  caller.exchange.start();
  callee.exchange.receive(await caller.next('commit'));
  caller.exchange.receive(await callee.next('nonce'));
  callee.exchange.receive(await caller.next('reveal'));
  await vi.waitFor(() => expect(callee.onCode).toHaveBeenCalled());
  await vi.waitFor(() => expect(caller.onCode).toHaveBeenCalled());
  return [caller.onCode.mock.calls[0]?.[0], callee.onCode.mock.calls[0]?.[0]] as number[][];
}

describe('extractFingerprint', () => {
  it('pulls the fingerprint out of an SDP as plain upper-case hex', () => {
    expect(extractFingerprint(sdp(FP_A))).toBe('AABBCCDDEEFF00112233445566778899');
    expect(extractFingerprint(sdp('ab:cd'))).toBe('ABCD');
  });

  it('trusts only one SHA-256 fingerprint', () => {
    expect(extractFingerprint('v=0\r\na=setup:actpass\r\n')).toBeNull();
    expect(extractFingerprint(sdp(FP_A) + sdp(FP_A))).toBe('AABBCCDDEEFF00112233445566778899');
    expect(extractFingerprint(sdp(FP_A) + sdp(FP_B))).toBeNull();
    expect(extractFingerprint(sdp(FP_A).replace('sha-256', 'sha-1'))).toBeNull();
  });
});

describe('the pictures', () => {
  it('are 64 different ones, each with a name of its own in every language', () => {
    expect(new Set(SAFETY_EMOJI).size).toBe(64);
    for (const { chat } of [enPages, ukPages, ruPages])
      expect(new Set(chat.safety.pictures).size).toBe(64);
  });
});

describe('createCodeExchange', () => {
  it('gives both sides the same four pictures, and others in the next chat', async () => {
    const [caller, callee] = await run(side('caller'), side('callee'));
    expect(caller).toHaveLength(4);
    expect(caller).toEqual(callee);
    expect(caller?.every(place => SAFETY_EMOJI[place] !== undefined)).toBe(true);

    const codes = new Set<string>();
    for (let i = 0; i < 4; i++) codes.add(String((await run(side('caller'), side('callee')))[0]));
    expect(codes.size).toBeGreaterThan(1);
  });

  it('gives different codes when the two sides see different certificates', async () => {
    // Equal by chance once in 16 million.
    const [caller, callee] = await run(
      side('caller', { caller: 'AA', callee: 'EE' }),
      side('callee', { caller: 'EE', callee: 'BB' })
    );
    expect(caller).not.toEqual(callee);
  });

  it('sends the number itself only after the other side has sent theirs', async () => {
    const caller = side('caller');
    caller.exchange.start();
    const commit = await caller.next('commit');
    expect(caller.sent).toHaveLength(1);
    caller.exchange.receive({ t: 'code', step: 'nonce', value: '1'.repeat(64) });
    expect((await caller.next('reveal')).value).not.toBe(commit.value);
  });

  it('refuses a number that was not promised', async () => {
    const callee = side('callee');
    callee.exchange.receive({ t: 'code', step: 'commit', value: '1'.repeat(64) });
    await callee.next('nonce');
    callee.exchange.receive({ t: 'code', step: 'reveal', value: '2'.repeat(64) });
    await vi.waitFor(() => expect(callee.onBroken).toHaveBeenCalledOnce());
    expect(callee.onCode).not.toHaveBeenCalled();
  });

  it('allows no second try and no other order', async () => {
    const callee = side('callee');
    callee.exchange.receive({ t: 'code', step: 'commit', value: '1'.repeat(64) });
    callee.exchange.receive({ t: 'code', step: 'commit', value: '2'.repeat(64) });
    await vi.waitFor(() => expect(callee.onBroken).toHaveBeenCalledOnce());
    expect(callee.sent.filter(({ step }) => step === 'nonce')).toHaveLength(1);

    const caller = side('caller');
    caller.exchange.receive({ t: 'code', step: 'nonce', value: '1'.repeat(64) });
    await vi.waitFor(() => expect(caller.onBroken).toHaveBeenCalledOnce());
    expect(caller.sent).toHaveLength(0);
  });

  it('gives up when the other side stays silent, unless the chat is over', () => {
    vi.useFakeTimers();
    const silent = side('callee');
    const ended = side('callee');
    ended.exchange.stop();
    vi.runAllTimers();
    vi.useRealTimers();
    expect(silent.onBroken).toHaveBeenCalledOnce();
    expect(ended.onBroken).not.toHaveBeenCalled();
  });
});
