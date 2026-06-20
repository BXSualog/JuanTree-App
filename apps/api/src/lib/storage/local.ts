import fs from "fs/promises";
import path from "path";
import type { StorageSaveInput } from "./index";

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

export async function saveToLocalStorage(input: StorageSaveInput): Promise<string> {
  const filePath = path.join(UPLOAD_ROOT, input.key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, input.buffer);
  return `/uploads/${input.key.replace(/\\/g, "/")}`;
}
