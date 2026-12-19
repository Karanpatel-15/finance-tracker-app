import { NextResponse } from 'next/server';
import { CountryCode, Products, type LinkTokenCreateRequest } from 'plaid/legacy';
import { plaid, plaidErr } from '@/lib/plaid';
import { accessToken } from '@/lib/sync';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { item_id, add_investments } = (await req.json().catch(() => ({}))) as { item_id?: string; add_investments?: boolean };
    const base: LinkTokenCreateRequest = {
      client_name: 'Finance Tracker',
      language: 'en',
      country_codes: [CountryCode.Us],
      user: { client_user_id: 'local-user' },
      ...(process.env.PLAID_REDIRECT_URI ? { redirect_uri: process.env.PLAID_REDIRECT_URI } : {}),
    };
    const request: LinkTokenCreateRequest = item_id
      ? { ...base, access_token: accessToken(item_id), ...(add_investments ? { additional_consented_products: [Products.Investments] } : {}) } // update mode: no products, optionally add consent
      : {
          ...base,
          products: [Products.Transactions],
          additional_consented_products: [Products.Liabilities],
          transactions: { days_requested: 365 },
        };
    const res = await plaid().linkTokenCreate(request);
    return NextResponse.json({ link_token: res.data.link_token });
  } catch (e) {
    const p = plaidErr(e);
    console.error('link token failed', p.error_type, p.error_code, p.request_id, p.message ?? '');
    return NextResponse.json({ error: p.display_message ?? p.message ?? p.error_code, error_code: p.error_code }, { status: 500 });
  }
}
