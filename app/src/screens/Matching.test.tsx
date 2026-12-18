import { it, expect } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Matching } from './Matching';
import { demoServices, renderWith } from '../test/fakes';

it('nối sai thì rung, nối đúng thì mờ, xong thì Hoàn thành!', async () => {
  renderWith(<Matching lessonId="l_demo" rng={() => 0.5} />, await demoServices());
  const btn = (t: string) => screen.getByRole('button', { name: t });
  fireEvent.click(btn('diverge')); fireEvent.click(btn('bushes'));
  expect(btn('diverge')).toHaveClass('shake');
  const answers = { diverge: 'split', undergrowth: 'bushes', tread: 'step', hence: 'from now', fair: 'beautiful' };
  for (const [l, r] of Object.entries(answers)) { fireEvent.click(btn(l)); fireEvent.click(btn(r)); }
  expect(btn('diverge')).toHaveClass('matched');
  expect(screen.getByText('Hoàn thành!')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Lượt mới'));
  expect(screen.queryByText('Hoàn thành!')).toBeNull();
});
