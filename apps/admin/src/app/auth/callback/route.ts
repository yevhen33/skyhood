import { NextResponse, type NextRequest } from 'next/server';
import { SIGN_IN_PATH } from '@/lib/gate';
import { createClient } from '@/lib/supabase/server';

/** Google sends the person back here with a one-time code; the proxy then asks for the second factor. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get('code');
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/', request.url));
  }
  return NextResponse.redirect(new URL(`${SIGN_IN_PATH}?failed=1`, request.url));
}
