import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  appendSheetRow,
  deleteSheetRowsByIndices,
  getSheetRows,
  withTabLock,
} from '@/lib/googleSheets';

interface BdtHistoryRecord {
  id: string;
  userId: string;
  amount: string;
  formattedNumber: string;
  englishWords: string;
  banglaWords: string;
  createdAt: string;
}

const MAX_HISTORY_PER_USER = 12;

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rows } = await getSheetRows<BdtHistoryRecord>('bdt_history');
    const items = rows
      .map((r) => r.data)
      .filter((item) => item.userId === session.user.id)
      .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
      .slice(0, MAX_HISTORY_PER_USER);

    return NextResponse.json({ items });
  } catch (err) {
    console.error('[GET /api/bdt-history]', err);
    return NextResponse.json(
      { error: 'Failed to load BDT conversion history.' },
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
      amount?: string;
      formattedNumber?: string;
      englishWords?: string;
      banglaWords?: string;
    };

    const formattedNumber = (body.formattedNumber ?? '').trim();
    const englishWords = (body.englishWords ?? '').trim();
    const banglaWords = (body.banglaWords ?? '').trim();
    const amount = (body.amount ?? '').trim();

    if (!formattedNumber || !englishWords) {
      return NextResponse.json(
        { error: 'Invalid BDT history payload.' },
        { status: 400 }
      );
    }

    const created: BdtHistoryRecord = {
      id: crypto.randomUUID(),
      userId: session.user.id,
      amount,
      formattedNumber,
      englishWords,
      banglaWords,
      createdAt: new Date().toISOString(),
    };

    await withTabLock('bdt_history', async () => {
      const { rows } = await getSheetRows<BdtHistoryRecord>('bdt_history');
      const userRows = rows
        .filter((r) => r.data.userId === session.user.id)
        .sort((a, b) =>
          String(b.data.createdAt ?? '').localeCompare(String(a.data.createdAt ?? ''))
        );

      const indicesToDelete: number[] = [];
      for (const entry of userRows) {
        if (
          entry.data.formattedNumber === formattedNumber &&
          entry.data.englishWords === englishWords
        ) {
          indicesToDelete.push(entry.rowIndex);
        }
      }

      const remainingCount = userRows.length - indicesToDelete.length;
      if (remainingCount >= MAX_HISTORY_PER_USER) {
        const kept = userRows.filter((e) => !indicesToDelete.includes(e.rowIndex));
        for (const overflow of kept.slice(MAX_HISTORY_PER_USER - 1)) {
          indicesToDelete.push(overflow.rowIndex);
        }
      }

      if (indicesToDelete.length > 0) {
        await deleteSheetRowsByIndices('bdt_history', indicesToDelete);
      }
    });

    await appendSheetRow('bdt_history', created as unknown as Record<string, unknown>);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/bdt-history]', err);
    return NextResponse.json(
      { error: 'Failed to save BDT history.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await withTabLock('bdt_history', async () => {
      const { rows } = await getSheetRows<BdtHistoryRecord>('bdt_history');
      const indices = rows
        .filter((r) => r.data.userId === session.user.id)
        .map((r) => r.rowIndex);
      await deleteSheetRowsByIndices('bdt_history', indices);
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/bdt-history]', err);
    return NextResponse.json(
      { error: 'Failed to clear BDT history.' },
      { status: 500 }
    );
  }
}
