// Uploads an image straight from the browser to Cloudinary (unsigned upload preset).
// Only the returned secure URL is sent to our API and stored in PostgreSQL.
const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png'];

// Returns an error message, or null if the file is fine.
export function checkImageFile(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Choose a JPEG or PNG image.';
  if (file.size > MAX_IMAGE_BYTES) return 'The image must be 5 MB or smaller.';
  return null;
}

export async function uploadImage(file) {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Image upload is not set up yet. Add the Cloudinary values to client/.env (see the README).');
  }

  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', UPLOAD_PRESET);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) throw new Error('The image could not be uploaded. Please try again.');

  const data = await response.json();
  return data.secure_url;
}
