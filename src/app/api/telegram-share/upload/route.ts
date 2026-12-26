import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  isTelegramStorageConfigured,
  MAX_TELEGRAM_UPLOAD_BYTES,
  saveSharedFileRecord,
  toPublicSharedFile,
  uploadFileToTelegram,
} from '@/lib/telegramStorage';
import type { SharedFileRecord } from '@/types/telegramShare';

const RATE_LIMIT_MAX = 15;
const RATE_LIMIT_WINDOW_MS = 5 * 60_000; // 15 uploads per 5 minutes

export async function POST(request: Request) {
  const session = await getServerSession();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: 'Sign in required to upload files to Cloud Share.' },
      { status: 401 }
    );
  }

  const rate = checkRateLimit(`tg-upload:${userId}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Upload rate limit exceeded. Please wait a moment before uploading again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  if (!isTelegramStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          'Telegram Cloud Storage is not configured. Set TELEGRAM_BOT_TOKEN and TELEGRAM_STORAGE_CHAT_ID in .env.local.',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const rawFile = formData.get('file');

    if (!(rawFile instanceof File)) {
      return NextResponse.json(
        { error: 'No file was provided in the request.' },
        { status: 400 }
      );
    }

    if (rawFile.size <= 0) {
      return NextResponse.json(
        { error: 'Cannot upload an empty file.' },
        { status: 400 }
      );
    }

    if (rawFile.size > MAX_TELEGRAM_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'File exceeds the Telegram Bot API upload limit.' },
        { status: 413 }
      );
    }

    const uploaderName =
      session.user.name || session.user.email || 'Signed-in User';

    const shareId = crypto.randomBytes(8).toString('base64url');
    const safeFileName = rawFile.name?.trim() || `file-${shareId}`;

    const tgResult = await uploadFileToTelegram(rawFile, {
      shareId,
      fileName: safeFileName,
      uploaderName,
    });

    const record: SharedFileRecord = {
      shareId,
      userId,
      uploaderName,
      fileName: safeFileName,
      mimeType: tgResult.mimeType || rawFile.type || 'application/octet-stream',
      fileSize: tgResult.fileSize || rawFile.size,
      telegramFileId: tgResult.telegramFileId,
      telegramMessageId: tgResult.telegramMessageId,
      downloadCount: 0,
      createdAt: new Date().toISOString(),
    };

    await saveSharedFileRecord(record);

    return NextResponse.json(
      {
        item: toPublicSharedFile(record),
        sharePath: `/share/${shareId}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/telegram-share/upload]', err);
    return NextResponse.json(
      { error: 'Failed to upload file to Telegram Cloud Storage.' },
      { status: 500 }
    );
  }
}
