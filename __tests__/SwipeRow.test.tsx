import { fireEvent, render, screen } from '@testing-library/react-native';
import { Ban, Pin } from 'lucide-react-native';
import { Text } from 'react-native';

import { SwipeRow } from '@/components/chat/SwipeRow';

const renderRow = (open: 'left' | 'right' | null, onPin = jest.fn(), onBlock = jest.fn()) =>
  render(
    <SwipeRow
      left={[{ key: 'pin', label: 'Pin', icon: Pin, onPress: onPin }]}
      right={[{ key: 'block', label: 'Block', icon: Ban, onPress: onBlock }]}
      open={open}
      onOpenChange={jest.fn()}
    >
      <Text>Ada</Text>
    </SwipeRow>,
  );

describe('SwipeRow', () => {
  it('runs the action tapped on the open side', async () => {
    const onPin = jest.fn();
    await renderRow('left', onPin);
    await fireEvent.press(screen.getByLabelText('Pin'));
    expect(onPin).toHaveBeenCalledTimes(1);
  });

  // The bug fixed on Android: the closed side lay invisibly over the open one and caught its taps.
  it('lets only the open side take taps', async () => {
    await renderRow('left');
    // The nearest container above each button that says whether it takes touches: that side's panel.
    const touchesOf = (label: string) => {
      let node = screen.getByLabelText(label).parent;
      while (node && node.props.pointerEvents === undefined) node = node.parent;
      return node?.props.pointerEvents;
    };
    expect(touchesOf('Block')).toBe('none');
    expect(touchesOf('Pin')).toBe('box-none');
  });
});
