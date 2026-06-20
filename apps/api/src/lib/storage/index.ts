import { saveToLocalStorage } from "./local";
import { saveToS3Storage } from "./s3";

export interface StorageSaveInput {
  buffer: Buffer;
  contentType: string;
  key: string;
}

export interface StorageProvider {
  save(input: StorageSaveInput): Promise<string>;
}

const localProvider: StorageProvider = {
  save: saveToLocalStorage,
};

const s3Provider: StorageProvider = {
  save: saveToS3Storage,
};

function getProvider(): StorageProvider {
  if (process.env.STORAGE_PROVIDER === "s3" || process.env.S3_BUCKET) {
    return s3Provider;
  }
  return localProvider;
}

export async function saveBinaryObject(input: StorageSaveInput): Promise<string> {
  return getProvider().save(input);
}

export { parseDataUrlImage } from "./parseImage";
