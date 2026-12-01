import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { Model, observe } from './model';

type Lifecycle = Model & {
  initialize?: () => void;
  start?: () => void;
  afterMount?: () => void;
  beforeUnmount?: () => void;
};
export function useModel<T extends Lifecycle>(create: () => T): T {
  const [model] = useState(() => observe(create()));
  useSyncExternalStore(model.subscribe, model.snapshot, model.snapshot);
  useEffect(() => {
    model.initialize?.();
    model.start?.();
    return () => {
      model.beforeUnmount?.();
      model.dispose();
    };
  }, [model]);
  useLayoutEffect(() => {
    model.afterMount?.();
  }, [model]);
  return model;
}
export function useStore<T extends Model>(store: T): T {
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  return store;
}
