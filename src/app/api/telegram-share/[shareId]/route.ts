import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  deleteSharedFileRecord,
  getSharedFileRecord,
  toPublicSharedFile,
} from '@/lib/telegramStorage';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareId: string }> }
) {
  try {
    const { shareId } = await params;
    const record = await getSharedFileRecord(shareId);
    if (!record) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }
    return NextResponse.json({ item: toPublicSharedFile(record) });
  } catch (err) {
    console.error('[GET /api/telegram-share/[shareId]]', err);
    return NextResponse.json(
      { error: 'Failed to load file details.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ shareId: string }> }
) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { shareId } = await params;
    const outcome = await deleteSharedFileRecord(shareId, session.user.id);

    if (!outcome.deleted) {
      return NextResponse.json(
        {
          error:
            outcome.status === 403
              ? 'You do not have permission to delete this file.'
              : 'Shared file not found.',
        },
        { status: outcome.status }
      );
    }

    return NextResponse.json({ deleted: true, shareId });
  } catch (err) {
    console.error('[DELETE /api/telegram-share/[shareId]]', err);
    return NextResponse.json(
      { error: 'Failed to delete shared file.' },
      { status: 500 }
    );
  }
}
