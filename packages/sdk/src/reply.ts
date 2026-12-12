/**
 * Waits for one of SDP's replies (us#20005, us#20010): listens on `source`, calls `send`, and resolves
 * with the `data` of the first message named `eventName` that `accept` allows. Rejects after timeoutMs.
 */
import type { MessageSource, SdpMessage } from './bridge.ts';

export function awaitReply<Data>(
  source: MessageSource,
  eventName: string,
  timeoutMs: number,
  send: () => void,
  request: string,
  accept: (data: unknown) => boolean = () => true,
): Promise<Data> {
  return new Promise((resolve, reject) => {
    const listener = (event: { data: unknown }) => {
      const reply = event.data as Partial<SdpMessage<Data>> | null;
      if (reply?.event_name === eventName && accept(reply.data)) {
        cleanup();
        resolve(reply.data as Data);
      }
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`SDP did not answer ${request} within ${timeoutMs} ms`));
    }, timeoutMs);
    const cleanup = () => {
      clearTimeout(timer);
      source.removeEventListener('message', listener);
    };
    source.addEventListener('message', listener);
    send();
  });
}
