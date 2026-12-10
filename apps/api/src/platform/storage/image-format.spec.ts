import { detectImageFormat } from './image-format.js';

describe('detectImageFormat', () => {
  it('reconhece JPEG, PNG e WebP pelos primeiros bytes', () => {
    expect(detectImageFormat(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.contentType).toBe(
      'image/jpeg',
    );
    expect(
      detectImageFormat(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))
        ?.contentType,
    ).toBe('image/png');
    expect(detectImageFormat(Buffer.from('RIFF0000WEBPVP8 ', 'ascii'))?.contentType).toBe(
      'image/webp',
    );
  });

  it('recusa o que não é imagem, mesmo com nome de imagem', () => {
    expect(detectImageFormat(Buffer.from('<svg onload="alert(1)"></svg>'))).toBeNull();
    expect(detectImageFormat(Buffer.from('%PDF-1.7'))).toBeNull();
    expect(detectImageFormat(Buffer.alloc(0))).toBeNull();
  });
});
