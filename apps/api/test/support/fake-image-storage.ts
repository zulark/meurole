import type { ImageStorage } from '../../src/platform/storage/image-storage.js';

export const FAKE_STORAGE_PREFIX = 'https://storage.test/event-covers/';

export class FakeImageStorage implements ImageStorage {
  readonly uploads: { path: string; contentType: string; size: number }[] = [];
  readonly removed: string[] = [];

  async upload(path: string, bytes: Buffer, contentType: string): Promise<string> {
    this.uploads.push({ path, contentType, size: bytes.length });
    return FAKE_STORAGE_PREFIX + path;
  }

  async removeByUrl(url: string, requiredPathPrefix: string): Promise<void> {
    const path = url.replace(FAKE_STORAGE_PREFIX, '');
    if (path.startsWith(requiredPathPrefix)) this.removed.push(path);
  }
}
