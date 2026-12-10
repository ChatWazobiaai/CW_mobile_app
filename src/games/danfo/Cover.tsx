import { memo } from 'react';
import { View } from 'react-native';

import { DanfoScene } from './Scene';
import { newRun, step, type DanfoState } from './engine';

/** A fixed moment of a run, with buses and cowries on the road, for the hub and the start screen. */
function postcard(): DanfoState {
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const state = newRun();
  // Run the road forward with the runner untouchable, so the picture is full of traffic.
  for (let i = 0; i < 260; i += 1) {
    state.powers.boost = 0;
    state.over = false;
    step(state, 1 / 30, random);
    state.over = false;
  }
  state.runner.y = 0;
  state.runner.vy = 0;
  state.runner.ground = 0;
  state.obstacles = state.obstacles.filter((obstacle) => obstacle.z > 3);
  return state;
}

const POSTCARD = postcard();

export const DanfoCover = memo(function DanfoCover({ width, height }: { width: number; height: number }) {
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <DanfoScene state={POSTCARD} width={width} height={height * 1.6} />
    </View>
  );
});
