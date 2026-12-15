import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  appendSheetRow,
  deleteSheetRowsByIndices,
  getSheetRows,
  updateSheetRowByIndex,
  withTabLock,
} from '@/lib/googleSheets';

export interface SpeedDialRecord {
  id: string;
  userId: string;
  title: string;
  url: string;
  icon: string;
  order: number;
  createdAt: string;
}

function sanitizeSafeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rows } = await getSheetRows<SpeedDialRecord>('speed_dials');
    const items = rows
      .map((r) => r.data)
      .filter((item) => item.userId === session.user.id)
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));

    return NextResponse.json({ items });
  } catch (err) {
    console.error('[GET /api/speed-dial]', err);
    return NextResponse.json(
      { error: 'Failed to load speed dial items.' },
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
      title?: string;
      url?: string;
      icon?: string;
    };

    const title = (body.title ?? '').trim();
    const safeUrl = sanitizeSafeUrl(body.url ?? '');
    const icon = (body.icon ?? 'emerald').trim() || 'emerald';

    if (!title || !safeUrl) {
      return NextResponse.json(
        { error: 'Valid title and http/https URL are required.' },
        { status: 400 }
      );
    }

    const { rows } = await getSheetRows<SpeedDialRecord>('speed_dials');
    const userItems = rows
      .map((r) => r.data)
      .filter((item) => item.userId === session.user.id);
    const maxOrder = userItems.reduce(
      (max, item) => Math.max(max, Number(item.order ?? 0)),
      -1
    );

    const created: SpeedDialRecord = {
      id: crypto.randomUUID(),
      userId: session.user.id,
      title,
      url: safeUrl,
      icon,
      order: maxOrder + 1,
      createdAt: new Date().toISOString(),
    };

    await appendSheetRow('speed_dials', created as unknown as Record<string, unknown>);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/speed-dial]', err);
    return NextResponse.json(
      { error: 'Failed to create speed dial item.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      title?: string;
      url?: string;
      icon?: string;
      orderedIds?: string[];
    };

    // Bulk reorder
    if (Array.isArray(body.orderedIds)) {
      const orderedIds = body.orderedIds;
      await withTabLock('speed_dials', async () => {
        const { headers, rows } = await getSheetRows<SpeedDialRecord>('speed_dials');
        const userRows = rows.filter((r) => r.data.userId === session.user.id);
        const orderIndexMap = new Map(orderedIds.map((id, idx) => [id, idx]));

        for (const entry of userRows) {
          const nextOrder = orderIndexMap.get(entry.data.id);
          if (typeof nextOrder === 'number' && Number(entry.data.order) !== nextOrder) {
            await updateSheetRowByIndex(
              'speed_dials',
              entry.rowIndex,
              { ...entry.data, order: nextOrder },
              headers
            );
          }
        }
      });

      return NextResponse.json({ ok: true });
    }

    // Single item edit
    const id = (body.id ?? '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Item id is required.' }, { status: 400 });
    }

    const updatedItem = await withTabLock('speed_dials', async () => {
      const { headers, rows } = await getSheetRows<SpeedDialRecord>('speed_dials');
      const target = rows.find(
        (r) => r.data.id === id && r.data.userId === session.user.id
      );
      if (!target) return null;

      const nextTitle =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim()
          : target.data.title;
      const nextUrl =
        typeof body.url === 'string'
          ? sanitizeSafeUrl(body.url) ?? target.data.url
          : target.data.url;
      const nextIcon =
        typeof body.icon === 'string' && body.icon.trim()
          ? body.icon.trim()
          : target.data.icon;

      const merged: SpeedDialRecord = {
        ...target.data,
        title: nextTitle,
        url: nextUrl,
        icon: nextIcon,
      };
      await updateSheetRowByIndex(
        'speed_dials',
        target.rowIndex,
        merged as unknown as Record<string, unknown>,
        headers
      );
      return merged;
    });

    if (!updatedItem) {
      return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    }

    return NextResponse.json({ item: updatedItem });
  } catch (err) {
    console.error('[PATCH /api/speed-dial]', err);
    return NextResponse.json(
      { error: 'Failed to update speed dial item.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'Item id is required.' }, { status: 400 });
    }

    const deleted = await withTabLock('speed_dials', async () => {
      const { rows } = await getSheetRows<SpeedDialRecord>('speed_dials');
      const target = rows.find(
        (r) => r.data.id === id && r.data.userId === session.user.id
      );
      if (!target) return false;
      await deleteSheetRowsByIndices('speed_dials', [target.rowIndex]);
      return true;
    });

    if (!deleted) {
      return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/speed-dial]', err);
    return NextResponse.json(
      { error: 'Failed to delete speed dial item.' },
      { status: 500 }
    );
  }
}
