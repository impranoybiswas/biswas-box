import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { appendSheetRow, getSheetRows } from '@/lib/googleSheets';

export interface NotepadFileRecord {
  fileId: string;
  userId: string;
  fileName: string;
  language: string;
  content: string;
  updatedAt: string;
  createdAt: string;
}

const MAX_SHEET_CELL_CHARS = 50000;

function sanitizeFileName(raw: unknown): string {
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  return cleaned ? cleaned.slice(0, 140) : 'untitled.txt';
}

function sanitizeLanguage(raw: unknown): string {
  const cleaned = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return cleaned || 'plaintext';
}

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rows } = await getSheetRows<NotepadFileRecord>('notepad_files');
    const files = rows
      .map((r) => r.data)
      .filter((item) => item.userId === session.user.id)
      .sort((a, b) =>
        String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? ''))
      );

    return NextResponse.json({ files });
  } catch (err) {
    console.error('[GET /api/notepad]', err);
    return NextResponse.json(
      { error: 'Failed to load saved notepad files.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      fileName?: unknown;
      language?: unknown;
      content?: unknown;
    };

    const fileName = sanitizeFileName(body.fileName);
    const language = sanitizeLanguage(body.language);
    const content = typeof body.content === 'string' ? body.content : '';

    if (content.length > MAX_SHEET_CELL_CHARS) {
      return NextResponse.json(
        {
          error:
            'File content exceeds the 50,000-character Google Sheets cell limit. Please shorten or download locally.',
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const file: NotepadFileRecord = {
      fileId: crypto.randomUUID(),
      userId: session.user.id,
      fileName,
      language,
      content,
      updatedAt: now,
      createdAt: now,
    };

    await appendSheetRow('notepad_files', file as unknown as Record<string, unknown>);
    return NextResponse.json({ file }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/notepad]', err);
    return NextResponse.json(
      { error: 'Failed to create notepad file.' },
      { status: 500 }
    );
  }
}
