import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { resolveAssetUrl } from '../../lib/configValidation';
import { SafeImage } from './SafeImage';

afterEach(cleanup);

describe('SafeImage', () => {
  it('renders an img with resolved relative asset URL', () => {
    render(
      <SafeImage
        src="./assets/media/avatar.gif"
        alt="Minh Đạt"
        className="w-24 h-24 rounded-full object-cover"
      />,
    );

    const img = screen.getByRole('img', { name: 'Minh Đạt' });
    expect(img.tagName).toBe('IMG');
    expect(img).toHaveAttribute('src', resolveAssetUrl('./assets/media/avatar.gif'));
    expect(img).toHaveClass('w-24', 'h-24', 'rounded-full', 'object-cover');
  });

  it('replaces broken image with accessible pastel fallback monogram on error', () => {
    const { container } = render(
      <SafeImage
        src="https://example.com/missing.jpg"
        alt="Instagram Preview"
        fallbackLabel="Instagram"
        className="w-12 h-12 rounded-full"
      />,
    );

    const img = screen.getByRole('img', { name: 'Instagram Preview' });
    fireEvent.error(img);

    expect(container.querySelector('img')).toBeNull();
    const fallback = screen.getByRole('img', { name: 'Instagram Preview' });
    expect(fallback).toBeInTheDocument();
    expect(fallback).toHaveClass('w-12', 'h-12', 'rounded-full');
    expect(screen.getByText('I')).toBeInTheDocument();
  });

  it('renders custom fallbackIcon when image fails or src is missing', () => {
    render(
      <SafeImage
        src=""
        alt="GitHub"
        fallbackIcon={<span data-testid="custom-fallback-icon">GH</span>}
        className="w-10 h-10"
      />,
    );

    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByTestId('custom-fallback-icon')).toBeInTheDocument();
  });

  it('blocks unsafe javascript: URLs and renders accessible fallback instead of img', () => {
    const { container } = render(
      <SafeImage
        src="javascript:alert(1)"
        alt="Untrusted Avatar"
        fallbackLabel="Minh Đạt"
        className="w-24 h-24 rounded-full"
      />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Untrusted Avatar' })).toBeInTheDocument();
    expect(screen.getByText('MĐ')).toBeInTheDocument();
  });

  it('recovers and renders img when src updates after an error', () => {
    const { rerender, container } = render(
      <SafeImage src="https://example.com/broken.png" alt="Cover" className="w-full h-40" />,
    );

    fireEvent.error(screen.getByRole('img', { name: 'Cover' }));
    expect(container.querySelector('img')).toBeNull();

    rerender(
      <SafeImage src="./assets/media/instagram-featured.jpeg" alt="Cover" className="w-full h-40" />,
    );

    const recovered = screen.getByRole('img', { name: 'Cover' });
    expect(recovered.tagName).toBe('IMG');
    expect(recovered).toHaveAttribute('src', resolveAssetUrl('./assets/media/instagram-featured.jpeg'));
  });

  it('falls back to fallbackSrc before rendering monogram when primary src fails', () => {
    render(
      <SafeImage
        src="https://unavatar.io/facebook/mdatchuyenhoa"
        fallbackSrc="./assets/media/facebook.jpeg"
        alt="Facebook Avatar"
        fallbackLabel="Facebook"
        className="w-12 h-12 rounded-full"
      />,
    );

    const primaryImg = screen.getByRole('img', { name: 'Facebook Avatar' });
    expect(primaryImg).toHaveAttribute('src', 'https://unavatar.io/facebook/mdatchuyenhoa');

    fireEvent.error(primaryImg);

    const fallbackImg = screen.getByRole('img', { name: 'Facebook Avatar' });
    expect(fallbackImg.tagName).toBe('IMG');
    expect(fallbackImg).toHaveAttribute('src', resolveAssetUrl('./assets/media/facebook.jpeg'));

    // If fallbackSrc also errors, falls back cleanly to pastel monogram
    fireEvent.error(fallbackImg);
    expect(screen.getByText('F')).toBeInTheDocument();
  });
});
