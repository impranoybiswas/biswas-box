import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSheetRows, upsertSheetRowByKey } from '@/lib/googleSheets';

interface ScratchpadRecord {
  userId: string;
  content: string;
  updatedAt: string;
}

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rows } = await getSheetRows<ScratchpadRecord>('scratchpads');
    const existing = rows.find((r) => r.data.userId === session.user.id)?.data;

    return NextResponse.json({
      content: typeof existing?.content === 'string' ? existing.content : '',
      updatedAt: existing?.updatedAt ?? null,
    });
  } catch (err) {
    console.error('[GET /api/scratchpad]', err);
    return NextResponse.json(
      { error: 'Failed to load scratchpad.' },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { content?: unknown };
    const content = typeof body.content === 'string' ? body.content : '';
    const updatedAt = new Date().toISOString();

    await upsertSheetRowByKey('scratchpads', 'userId', session.user.id, {
      userId: session.user.id,
      content,
      updatedAt,
    });

    return NextResponse.json({ content, updatedAt });
  } catch (err) {
    console.error('[PUT /api/scratchpad]', err);
    return NextResponse.json(
      { error: 'Failed to save scratchpad.' },
      { status: 500 }
    );
  }
}
