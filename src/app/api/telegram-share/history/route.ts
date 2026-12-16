import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { listUserSharedFiles } from '@/lib/telegramStorage';

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const items = await listUserSharedFiles(session.user.id);
    return NextResponse.json({ items });
  } catch (err) {
    console.error('[GET /api/telegram-share/history]', err);
    return NextResponse.json(
      { error: 'Failed to load shared file history.' },
      { status: 500 }
    );
  }
}
