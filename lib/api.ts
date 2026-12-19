// Where the backend lives. Production uses these defaults; a local or
// staging copy sets NEXT_PUBLIC_API_ORIGIN / NEXT_PUBLIC_UPLOAD_ORIGIN (and
// NEST_API_ORIGIN for the /nest-api rewrite in next.config) to point at its
// own backend, so nothing it does reaches production.
export const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN || "https://dn2h1x2q2afc3.cloudfront.net";
// Uploads go to the same backend as everything else (they used to go to an
// older, separate backend). Needs that backend's S3 access in place.
export const UPLOAD_ORIGIN = process.env.NEXT_PUBLIC_UPLOAD_ORIGIN || API_ORIGIN;

// Uploaded media (images, video, audio) is served through the CloudFront CDN
// in front of the uploads bucket (backend infra/media-cdn.yaml): far faster
// than the bucket's own region. Older links point straight at the bucket;
// mediaUrl() shows them through the CDN too. Anything else is left alone.
export const MEDIA_CDN = (process.env.NEXT_PUBLIC_MEDIA_CDN || "https://d1xkn82mp4670a.cloudfront.net").replace(/\/+$/, "");
const MEDIA_BUCKET = process.env.NEXT_PUBLIC_MEDIA_BUCKET || "opinionthbucket";
const bucketUrl = new RegExp(
  `^https://(?:${MEDIA_BUCKET}\\.s3(?:[.-][a-z0-9-]+)?\\.amazonaws\\.com/|s3(?:[.-][a-z0-9-]+)?\\.amazonaws\\.com/${MEDIA_BUCKET}/)`,
  "i",
);
export const mediaUrl = <T extends string | null | undefined>(url: T): T =>
  (url && MEDIA_CDN && bucketUrl.test(url) ? url.replace(bucketUrl, `${MEDIA_CDN}/`) : url) as T;
