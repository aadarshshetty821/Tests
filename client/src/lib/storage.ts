/**
 * Client-side storage utilities for uploading files to S3
 */

export async function storagePut(
  key: string,
  data: Uint8Array | Buffer | string,
  contentType?: string
): Promise<{ url: string; key: string }> {
  // Call backend endpoint to upload file
  const formData = new FormData();
  formData.append("key", key);
  formData.append("file", new Blob([data as any], { type: contentType }));

  const response = await fetch("/api/trpc/storage.upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Failed to upload file");
  }

  const result = await response.json();
  return result;
}
