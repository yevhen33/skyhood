import { render } from '@testing-library/react';
import { Avatar } from './Avatar.tsx';

describe('Avatar', () => {
  it('draws the chosen cloud on its background, hidden from screen readers', () => {
    const { container } = render(<Avatar value="cool-violet" name="Ann" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg?.querySelector('circle')).toHaveClass('fill-avatar-violet');
  });

  it('shows initials for an unknown value', () => {
    const { container } = render(<Avatar value="rocket-gold" name="Ann Lee" size="lg" />);
    expect(container.querySelector('svg')).toBeNull();
    expect(container).toHaveTextContent('AL');
  });
});
