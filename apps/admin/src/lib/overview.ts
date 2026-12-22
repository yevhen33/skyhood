import 'server-only';
import { createClient } from './supabase/server';

export interface Overview {
  accounts: number;
  accounts7: number;
  accounts30: number;
  active7: number;
  active30: number;
  reportedNew: number;
  reportedInProgress: number;
  restricted: number;
  /** Null for moderators: messages are for admins. */
  newMessages: number | null;
  signups: { day: string; count: number }[];
}

interface OverviewRecord {
  accounts: number;
  accounts_7_days: number;
  accounts_30_days: number;
  active_7_days: number;
  active_30_days: number;
  reported_new: number;
  reported_in_progress: number;
  restricted: number;
  new_messages: number | null;
}

/** The rows of staff_signups_by_day; anything else is a broken contract, not data. */
function toSignups(data: unknown): Overview['signups'] {
  if (!Array.isArray(data)) throw new Error('Unexpected signups answer');
  return data.map((row: unknown) => {
    if (typeof row !== 'object' || row === null) throw new Error('Unexpected signups row');
    const { day, signups } = row as Record<string, unknown>;
    if (typeof day !== 'string') throw new Error('Unexpected signups day');
    return { day, count: Number(signups) };
  });
}

/** Totals computed by the database for staff only; no row is about a person. */
export async function loadOverview(): Promise<Overview> {
  const supabase = await createClient();
  const [totals, signups] = await Promise.all([
    supabase.rpc('staff_overview').single<OverviewRecord>(),
    supabase.rpc('staff_signups_by_day')
  ]);
  if (totals.error) throw new Error(`Loading the overview failed: ${totals.error.message}`);
  if (signups.error) throw new Error(`Loading signups failed: ${signups.error.message}`);
  const t = totals.data;
  return {
    accounts: Number(t.accounts),
    accounts7: Number(t.accounts_7_days),
    accounts30: Number(t.accounts_30_days),
    active7: Number(t.active_7_days),
    active30: Number(t.active_30_days),
    reportedNew: Number(t.reported_new),
    reportedInProgress: Number(t.reported_in_progress),
    restricted: Number(t.restricted),
    newMessages: t.new_messages === null ? null : Number(t.new_messages),
    signups: toSignups(signups.data)
  };
}
