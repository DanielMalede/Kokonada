// A listener handle, the shape NativeEventEmitter returns. The JS fallbacks hand out one that does nothing:
// without the native module no event ever fires.
export type Subscription = { remove(): void };

export function inertSubscription(): Subscription {
  return { remove() {} };
}
