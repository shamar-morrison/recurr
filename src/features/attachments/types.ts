export type AttachmentKind = 'image' | 'pdf';

/** A receipt or other file kept with a subscription. Stored in users/{uid}/attachments. */
export type Attachment = {
  id: string;
  subscriptionId: string;
  /** The charge it's a receipt for: its scheduled day (YYYY-MM-DD), as payment records use. */
  chargeDate?: string;
  name: string;
  kind: AttachmentKind;
  mimeType: string;
  /** Bytes. */
  size: number;
  /** Where the file is in Firebase Storage. */
  path: string;
  createdAt: number;
};

/** A file picked on the phone, ready to upload. */
export type PickedFile = {
  uri: string;
  name: string;
  kind: AttachmentKind;
  mimeType: string;
  size: number;
};

export const MAX_ATTACHMENTS = 20;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Photos are shrunk so the longer side is at most this many pixels. */
export const IMAGE_MAX_EDGE = 2000;
export const IMAGE_QUALITY = 0.7;

export const attachmentsKey = (uid: string | undefined, subscriptionId: string) =>
  ['attachments', uid ?? null, subscriptionId] as const;
