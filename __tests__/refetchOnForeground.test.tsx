import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

const mockListeners: Array<(s: string) => void> = [];
const mockRemove = jest.fn();
let mockCurrentState = 'active';

import {AppState} from 'react-native';
import {useRefetchOnForeground} from '../src/hooks/useRefetchOnForeground';

const emit = async (state: string) => {
  await act(async () => {
    mockListeners.forEach(l => l(state));
  });
};

let focused = true;
const refetch = jest.fn();
const Harness = ({fn = refetch}: {fn?: () => any}) => {
  useRefetchOnForeground(fn, () => focused);
  return null;
};

let tree: ReactTestRenderer.ReactTestRenderer;
beforeEach(() => {
  (AppState as any).currentState = mockCurrentState;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
    mockListeners.push(cb);
    return {remove: mockRemove};
  }) as any);
  mockListeners.length = 0;
  mockRemove.mockReset();
  mockCurrentState = 'active';
  focused = true;
  refetch.mockReset().mockResolvedValue(undefined);
  act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });
});
afterEach(() => {
  act(() => tree.unmount());
  jest.restoreAllMocks();
});

describe('useRefetchOnForeground', () => {
  it('refetches when the app returns from background', async () => {
    await emit('background');
    await emit('active');
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('does not refetch for an inactive to active blip', async () => {
    await emit('inactive');
    await emit('active');
    expect(refetch).not.toHaveBeenCalled();
  });

  it('refetches only once per resume', async () => {
    await emit('background');
    await emit('active');
    await emit('active');
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('refetches again on the next resume', async () => {
    await emit('background');
    await emit('active');
    await emit('inactive');
    await emit('background');
    await emit('active');
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it('skips the refetch when the screen is not focused', async () => {
    focused = false;
    await emit('background');
    await emit('active');
    expect(refetch).not.toHaveBeenCalled();
  });

  it('swallows a failing refetch', async () => {
    refetch.mockRejectedValue(new Error('Network Error'));
    await emit('background');
    await expect(emit('active')).resolves.toBeUndefined();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('swallows a synchronous throw from the refetch', async () => {
    refetch.mockImplementation(() => {
      throw new Error('boom');
    });
    await emit('background');
    await expect(emit('active')).resolves.toBeUndefined();
  });

  it('uses the latest callback after a re-render', async () => {
    const next = jest.fn();
    act(() => tree.update(<Harness fn={next} />));
    await emit('background');
    await emit('active');
    expect(next).toHaveBeenCalledTimes(1);
    expect(refetch).not.toHaveBeenCalled();
  });

  it('subscribes once and unsubscribes on unmount', () => {
    expect(mockListeners).toHaveLength(1);
    act(() => tree.unmount());
    expect(mockRemove).toHaveBeenCalledTimes(1);
    act(() => {
      tree = ReactTestRenderer.create(<Harness />);
    });
  });
});
