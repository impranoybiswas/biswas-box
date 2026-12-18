import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  deleteSheetRowsByIndices,
  getSheetRows,
  updateSheetRowByIndex,
  withTabLock,
} from '@/lib/googleSheets';
import type { NotepadFileRecord } from '@/app/api/notepad/route';

const MAX_SHEET_CELL_CHARS = 50000;

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { fileId } = await params;
    const cleanId = fileId.trim();
    if (!cleanId) {
      return NextResponse.json({ error: 'File ID is required.' }, { status: 400 });
    }

    const body = (await req.json()) as {
      fileName?: unknown;
      language?: unknown;
      content?: unknown;
    };

    const nextContent = typeof body.content === 'string' ? body.content : undefined;
    if (nextContent !== undefined && nextContent.length > MAX_SHEET_CELL_CHARS) {
      return NextResponse.json(
        {
          error:
            'File content exceeds the 50,000-character Google Sheets cell limit.',
        },
        { status: 400 }
      );
    }

    const updatedFile = await withTabLock('notepad_files', async () => {
      const { headers, rows } = await getSheetRows<NotepadFileRecord>('notepad_files');
      const target = rows.find(
        (r) => r.data.fileId === cleanId && r.data.userId === session.user.id
      );
      if (!target) return null;

      const fileName =
        typeof body.fileName === 'string' && body.fileName.trim()
          ? body.fileName.trim().slice(0, 140)
          : target.data.fileName;
      const language =
        typeof body.language === 'string' && body.language.trim()
          ? body.language.trim().toLowerCase()
          : target.data.language;
      const content =
        nextContent !== undefined ? nextContent : String(target.data.content ?? '');

      const merged: NotepadFileRecord = {
        ...target.data,
        fileName,
        language,
        content,
        updatedAt: new Date().toISOString(),
      };

      await updateSheetRowByIndex(
        'notepad_files',
        target.rowIndex,
        merged as unknown as Record<string, unknown>,
        headers
      );

      return merged;
    });

    if (!updatedFile) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    return NextResponse.json({ file: updatedFile });
  } catch (err) {
    console.error('[PUT /api/notepad/[fileId]]', err);
    return NextResponse.json(
      { error: 'Failed to save notepad file.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { fileId } = await params;
    const cleanId = fileId.trim();
    if (!cleanId) {
      return NextResponse.json({ error: 'File ID is required.' }, { status: 400 });
    }

    const deleted = await withTabLock('notepad_files', async () => {
      const { rows } = await getSheetRows<NotepadFileRecord>('notepad_files');
      const target = rows.find(
        (r) => r.data.fileId === cleanId && r.data.userId === session.user.id
      );
      if (!target) return false;
      await deleteSheetRowsByIndices('notepad_files', [target.rowIndex]);
      return true;
    });

    if (!deleted) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/notepad/[fileId]]', err);
    return NextResponse.json(
      { error: 'Failed to delete notepad file.' },
      { status: 500 }
    );
  }
}
