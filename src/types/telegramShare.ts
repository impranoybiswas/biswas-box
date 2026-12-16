export interface SharedFileRecord {
  shareId: string;
  userId: string;
  uploaderName: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  telegramFileId: string;
  telegramMessageId: string;
  downloadCount: number;
  createdAt: string;
}

/**
 * Public-safe projection returned to browser clients and /share/[shareId] viewers.
 * Never includes telegramFileId or telegramMessageId.
 */
export interface PublicSharedFile {
  shareId: string;
  uploaderName: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  downloadCount: number;
  createdAt: string;
}
