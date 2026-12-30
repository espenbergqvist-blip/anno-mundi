import { expect, it } from 'vitest';
import { keepMessages } from './keepMessages.ts';

const message = (data: unknown, ports: MessagePort[] = []) =>
  new MessageEvent('message', { data, ports });

/** Speed pass 5: what the page asks before the worker is ready is answered in order, later. */
it('messages kept for the worker are handed on in order, one by one, before later ones', async () => {
  const scope = new EventTarget();
  const handOn = keepMessages(scope);
  const log: string[] = [];
  const { port1 } = new MessageChannel();
  scope.dispatchEvent(message('first', [port1]));
  scope.dispatchEvent(message('second'));
  // The worker proper listens only now; each message has a tail of short waits, as its calls do.
  scope.addEventListener('message', (e) => {
    const { data, ports } = e as MessageEvent<string>;
    log.push(`${data} ${ports.length}`);
    // Asked while the kept ones are handed on: it waits for its turn.
    if (data === 'first') scope.dispatchEvent(message('third'));
    void (async () => {
      for (let i = 0; i < 20; i++) await null;
      log.push(`${data} done`);
    })();
  });
  expect(log).toEqual([]);
  await handOn();
  expect(log).toEqual([
    'first 1',
    'first done',
    'second 0',
    'second done',
    'third 0',
    'third done',
  ]);
  // From now on messages go straight to the worker.
  scope.dispatchEvent(message('fourth'));
  expect(log.at(-1)).toBe('fourth 0');
  port1.close();
});

it('without any message there is nothing to hand on', async () => {
  const scope = new EventTarget();
  const handOn = keepMessages(scope);
  await handOn();
  const heard: unknown[] = [];
  scope.addEventListener('message', (e) => heard.push((e as MessageEvent).data));
  scope.dispatchEvent(message(1));
  expect(heard).toEqual([1]);
});
