export interface UploadCapture {
  shotId: string;
  blob: Blob;
}

export interface UploadResult {
  ok: boolean;
  status: number;
  body: unknown;
}

// Sends all six images as multipart/form-data to the given endpoint.
// Field name per image = shotId (smile, mouth_open, upper_jaw, ...).
// authToken is optional — pass it if the endpoint is protected, or leave
// undefined for a token-in-URL intake route.
export async function uploadCaptures(
  captures: UploadCapture[],
  endpoint: string,
  authToken?: string
): Promise<UploadResult> {
  const form = new FormData();
  captures.forEach((c) => form.append(c.shotId, c.blob, `${c.shotId}.jpg`));
  form.append('shot_ids', JSON.stringify(captures.map((c) => c.shotId)));

  const res = await fetch(endpoint, {
    method: 'POST',
    // Do NOT set Content-Type — browser sets multipart boundary automatically.
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    body: form,
  });

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* endpoint may not return JSON */
  }
  return { ok: res.ok, status: res.status, body };
}
