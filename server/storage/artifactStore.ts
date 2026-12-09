import type { ServerConfig } from '../config.ts';

export interface StoredArtifactDescriptor {
  key: string;
  bucket: string;
  region: string;
  storageDriver: 's3' | 'local-memory';
  createdAt: string;
}

/**
 * Storage abstraction prepared for AWS S3 migration.
 * Local preview uses in-memory metadata tracking; production AWS Lambda swaps to @aws-sdk/client-s3 PutObject/GetSignedUrl.
 */
export class ArtifactStore {
  private readonly config: ServerConfig;
  private readonly records = new Map<string, { contentType: string; bytes: number; createdAt: string }>();

  constructor(config: ServerConfig) {
    this.config = config;
  }

  describeTarget(key: string): StoredArtifactDescriptor {
    return {
      key,
      bucket: this.config.s3ExportBucket || 'atlassat-local-artifacts',
      region: this.config.awsRegion,
      storageDriver: this.config.s3ExportBucket ? 's3' : 'local-memory',
      createdAt: new Date().toISOString(),
    };
  }

  registerArtifact(key: string, contentType: string, bytes: number): StoredArtifactDescriptor {
    const desc = this.describeTarget(key);
    this.records.set(key, { contentType, bytes, createdAt: desc.createdAt });
    return desc;
  }
}
