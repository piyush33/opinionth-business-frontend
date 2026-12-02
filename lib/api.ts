// Where the backend lives. Production uses these defaults; a local or
// staging copy sets NEXT_PUBLIC_API_ORIGIN / NEXT_PUBLIC_UPLOAD_ORIGIN (and
// NEST_API_ORIGIN for the /nest-api rewrite in next.config) to point at its
// own backend, so nothing it does reaches production.
export const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN || "https://dn2h1x2q2afc3.cloudfront.net";
// Uploads go to the same backend as everything else (they used to go to an
// older, separate backend). Needs that backend's S3 access in place.
export const UPLOAD_ORIGIN = process.env.NEXT_PUBLIC_UPLOAD_ORIGIN || API_ORIGIN;
