import "server-only";

import type { LogicalStorageBucket } from "./buckets";
import type {
  CreateStorageUploadTargetInput,
  ListStorageObjectsInput,
  ObjectStorage,
  PutStorageObjectInput,
  StorageDriver,
  StorageHead,
  StorageObject,
  StorageObjectRef,
  StorageReadResult,
  StorageUploadTarget,
} from "./types";

// Cloudflare-build stand-in for the s3/local drivers. Reachable only when
// next.config.ts aliases those specifiers here (NEXT_CF_BUILD=1); Node,
// Vercel, and self-host builds always load the real drivers.
abstract class UnavailableObjectStorage implements ObjectStorage {
  abstract readonly driver: StorageDriver;

  private unavailable(): never {
    throw new Error(
      `The ${this.driver} storage driver is unavailable in the Cloudflare build (REQUO_STORAGE_DRIVER must be supabase there).`,
    );
  }

  async createUploadTarget(
    _input: CreateStorageUploadTargetInput,
  ): Promise<StorageUploadTarget> {
    return this.unavailable();
  }

  async put(_input: PutStorageObjectInput): Promise<void> {
    return this.unavailable();
  }

  async head(_input: StorageObjectRef): Promise<StorageHead | null> {
    return this.unavailable();
  }

  async get(_input: StorageObjectRef): Promise<StorageReadResult> {
    return this.unavailable();
  }

  async delete(_input: StorageObjectRef): Promise<void> {
    return this.unavailable();
  }

  async deleteMany(_input: {
    bucket: LogicalStorageBucket;
    paths: string[];
  }): Promise<void> {
    return this.unavailable();
  }

  async list(_input: ListStorageObjectsInput): Promise<StorageObject[]> {
    return this.unavailable();
  }

  async ping(): Promise<void> {
    return this.unavailable();
  }
}

export class S3ObjectStorage extends UnavailableObjectStorage {
  readonly driver = "s3" as const;
}

export class LocalObjectStorage extends UnavailableObjectStorage {
  readonly driver = "local" as const;
}
