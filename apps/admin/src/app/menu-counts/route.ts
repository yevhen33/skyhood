import { NextResponse } from 'next/server';
import { loadCounts, toMenuCounts } from '@/lib/loadMenuCounts';
import { checkStaff } from '@/lib/staff';

const NO_STORE = { headers: { 'Cache-Control': 'private, no-store' } };

/** The badges of the menu, which an open panel asks for every minute. */
export async function GET(): Promise<NextResponse> {
  const check = await checkStaff();
  if ('error' in check) {
    const status = check.error === 'not_staff' ? 403 : 503;
    return NextResponse.json({ error: check.error }, { status, ...NO_STORE });
  }
  const { reports, messages } = await loadCounts(check.staff.role);
  if (reports === null || messages === null) {
    return NextResponse.json({ error: 'failed' }, { status: 503, ...NO_STORE });
  }
  return NextResponse.json(await toMenuCounts(reports, messages), NO_STORE);
}
