import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import { dirname, resolve, sep } from 'path';
import type { Readable } from 'stream';
import type { EnvConfig } from '../../config/env.validation';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: 's3' | 'local';
  private readonly localRoot: string;
  private readonly bucket: string;
  private readonly s3Client: S3Client | null = null;

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    const requested = this.config.get('STORAGE_PROVIDER', { infer: true });
    const accessKeyId =
      this.config.get('AWS_ACCESS_KEY_ID', { infer: true }) ??
      this.config.get('S3_ACCESS_KEY_ID', { infer: true });
    const secretAccessKey =
      this.config.get('AWS_SECRET_ACCESS_KEY', { infer: true }) ??
      this.config.get('S3_SECRET_ACCESS_KEY', { infer: true });
    const endpoint =
      this.config.get('AWS_ENDPOINT_URL_S3', { infer: true }) ??
      this.config.get('S3_ENDPOINT', { infer: true });
    const region =
      this.config.get('AWS_REGION', { infer: true }) ??
      this.config.get('S3_REGION', { infer: true });
    const configuredBucket = this.config.get('S3_BUCKET', { infer: true });
    this.bucket =
      endpoint?.includes('neon.tech') && configuredBucket === 'jobpilot-resumes'
        ? 'uploads'
        : configuredBucket;
    this.localRoot = resolve(process.cwd(), this.config.get('LOCAL_STORAGE_DIR', { infer: true }));

    const neonStorageReady = Boolean(
      this.config.get('AWS_ACCESS_KEY_ID', { infer: true }) &&
        this.config.get('AWS_SECRET_ACCESS_KEY', { infer: true }) &&
        this.config.get('AWS_ENDPOINT_URL_S3', { infer: true }),
    );

    if ((requested === 's3' || neonStorageReady) && accessKeyId && secretAccessKey) {
      this.provider = 's3';
      this.s3Client = new S3Client({
        region,
        endpoint,
        forcePathStyle: true,
        credentials: { accessKeyId, secretAccessKey },
      });
    } else {
      this.provider = 'local';
      if (requested === 's3') {
        this.logger.warn(
          'S3 credentials missing; falling back to local disk storage for resume files.',
        );
      }
    }
  }

  getActiveProvider(): 's3' | 'local' {
    return this.provider;
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<string> {
    const normalizedKey = this.normalizeKey(key);
    if (this.provider === 's3' && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: normalizedKey,
          Body: body,
          ContentType: contentType,
        }),
      );
      return normalizedKey;
    }

    const targetPath = this.resolveSafeLocalPath(normalizedKey);
    await mkdir(dirname(targetPath), { recursive: true });
    await writeFile(targetPath, body);
    return normalizedKey;
  }

  async getObject(key: string): Promise<Buffer> {
    const normalizedKey = this.normalizeKey(key);
    if (this.provider === 's3' && this.s3Client) {
      const result = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: normalizedKey,
        }),
      );
      if (!result.Body) {
        throw new NotFoundException('Stored file not found');
      }
      return this.streamToBuffer(result.Body as Readable);
    }

    const targetPath = this.resolveSafeLocalPath(normalizedKey);
    try {
      return await readFile(targetPath);
    } catch {
      throw new NotFoundException('Stored file not found');
    }
  }

  async deleteObject(key: string): Promise<void> {
    const normalizedKey = this.normalizeKey(key);
    try {
      if (this.provider === 's3' && this.s3Client) {
        await this.s3Client.send(
          new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: normalizedKey,
          }),
        );
        return;
      }
      const targetPath = this.resolveSafeLocalPath(normalizedKey);
      await unlink(targetPath);
    } catch {
      // Ignore missing files on deletion so database cleanup always succeeds.
    }
  }

  private normalizeKey(key: string): string {
    return key.replace(/\\/g, '/').replace(/^\/+/, '');
  }

  private resolveSafeLocalPath(key: string): string {
    const resolved = resolve(this.localRoot, key);
    if (!resolved.startsWith(`${this.localRoot}${sep}`) && resolved !== this.localRoot) {
      throw new Error('Invalid storage key path traversal attempt');
    }
    return resolved;
  }

  private async streamToBuffer(stream: Readable): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
}
