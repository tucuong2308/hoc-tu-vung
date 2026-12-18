import { useEffect, useState } from 'preact/hooks';
import { useServices } from './services';
import type { StoreState } from './store';

/** Current store state; re-renders the component whenever the store changes. */
export function useStoreState(): StoreState {
  const { store } = useServices();
  const [state, setState] = useState(store.getState());
  useEffect(() => {
    setState(store.getState());
    return store.subscribe(() => setState(store.getState()));
  }, [store]);
  return state;
}
