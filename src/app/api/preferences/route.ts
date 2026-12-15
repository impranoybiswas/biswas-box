import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSheetRows, upsertSheetRowByKey } from '@/lib/googleSheets';

interface PreferencesRecord {
  userId: string;
  defaultSearchEngine: string | null;
  pinnedTools: string | null;
  updatedAt: string | null;
}

function parsePinnedTools(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rows } = await getSheetRows<PreferencesRecord>('user_preferences');
    const existing = rows.find((r) => r.data.userId === session.user.id)?.data;

    return NextResponse.json({
      defaultSearchEngine: existing?.defaultSearchEngine || 'google',
      pinnedTools: parsePinnedTools(existing?.pinnedTools),
      updatedAt: existing?.updatedAt ?? null,
    });
  } catch (err) {
    console.error('[GET /api/preferences]', err);
    return NextResponse.json(
      { error: 'Failed to load user preferences.' },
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
    const body = (await req.json()) as {
      defaultSearchEngine?: string;
      pinnedTools?: string[];
    };

    const { rows } = await getSheetRows<PreferencesRecord>('user_preferences');
    const existing = rows.find((r) => r.data.userId === session.user.id)?.data;

    const defaultSearchEngine =
      typeof body.defaultSearchEngine === 'string' && body.defaultSearchEngine.trim()
        ? body.defaultSearchEngine.trim()
        : existing?.defaultSearchEngine || 'google';

    const pinnedTools = Array.isArray(body.pinnedTools)
      ? body.pinnedTools.map(String)
      : parsePinnedTools(existing?.pinnedTools);

    const updatedAt = new Date().toISOString();

    await upsertSheetRowByKey('user_preferences', 'userId', session.user.id, {
      userId: session.user.id,
      defaultSearchEngine,
      pinnedTools: JSON.stringify(pinnedTools),
      updatedAt,
    });

    return NextResponse.json({
      defaultSearchEngine,
      pinnedTools,
      updatedAt,
    });
  } catch (err) {
    console.error('[PUT /api/preferences]', err);
    return NextResponse.json(
      { error: 'Failed to save user preferences.' },
      { status: 500 }
    );
  }
}
