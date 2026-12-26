/**
 * Pluggable avatar storage adapter interface.
 * Custom image upload is intentionally deferred; wire R2 / S3 / Supabase Storage /
 * local disk here when enabling POST /api/user/avatar/upload without changing route contracts.
 */
export interface AvatarStorageAdapter {
  isConfigured(): boolean;
  isManagedImageUrl(imageUrl: string | null | undefined): boolean;
  extractOwnedKey(imageUrl: string, userId: string): string | null;
  upload(params: {
    userId: string;
    buffer: Buffer;
    mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  }): Promise<{ key: string; url: string }>;
  delete(key: string): Promise<void>;
}

class UnconfiguredAvatarStorage implements AvatarStorageAdapter {
  isConfigured(): boolean {
    return false;
  }

  isManagedImageUrl(imageUrl: string | null | undefined): boolean {
    return Boolean(imageUrl && imageUrl.startsWith('/api/user/avatar/file/'));
  }

  extractOwnedKey(imageUrl: string, userId: string): string | null {
    const prefix = '/api/user/avatar/file/';
    if (!imageUrl.startsWith(prefix)) return null;
    const key = imageUrl.slice(prefix.length);
    return key.startsWith(`avatars/${userId}-`) ? key : null;
  }

  async upload(): Promise<{ key: string; url: string }> {
    throw new Error('Custom avatar upload storage is not configured yet.');
  }

  async delete(): Promise<void> {
    // No-op until a storage backend is wired in.
  }
}

export const avatarStorage: AvatarStorageAdapter = new UnconfiguredAvatarStorage();
