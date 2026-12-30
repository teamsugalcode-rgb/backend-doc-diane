import { BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

/** Saves files in the public Supabase bucket, so never use it for patient files. */
@Injectable()
export class StorageService {
  private logger = new Logger(StorageService.name);

  /** Returns the public address of the saved file. */
  async upload(path: string, body: Buffer, contentType: string): Promise<string> {
    const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !SUPABASE_BUCKET) {
      throw new ServiceUnavailableException('Image upload is not set up: the SUPABASE_ values are missing in the backend .env');
    }
    const storage = `${SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object`;
    let reason: string;
    try {
      const res = await fetch(`${storage}/${SUPABASE_BUCKET}/${path}`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
          'Content-Type': contentType,
          'Cache-Control': 'max-age=31536000', // every upload gets a new path
        },
        body: new Uint8Array(body),
      });
      if (res.ok) return `${storage}/public/${SUPABASE_BUCKET}/${path}`;
      reason = `${res.status} ${await res.text()}`;
    } catch (err) {
      reason = String(err);
    }
    this.logger.error(`Upload to ${SUPABASE_BUCKET} failed: ${reason}`);
    throw new BadGatewayException('The image could not be saved to Supabase storage');
  }
}
