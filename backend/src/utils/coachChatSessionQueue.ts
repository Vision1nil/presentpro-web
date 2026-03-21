/**
 * Serializes coach-chat handling per (user, session) so concurrent POSTs cannot
 * read the same messages snapshot and overwrite each other's writes.
 */
const tailByKey = new Map<string, Promise<unknown>>();

export function runCoachChatSerialized<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = tailByKey.get(key) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(() => fn());
  tailByKey.set(key, next);
  void next.finally(() => {
    if (tailByKey.get(key) === next) {
      tailByKey.delete(key);
    }
  });
  return next;
}
