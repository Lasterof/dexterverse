import { NextResponse } from 'next/server';
import { generateNewVerificationCode } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json({ error: 'Укажите email' }, { status: 400 });
    }

    const { code, token, name } = generateNewVerificationCode(email);
    await sendVerificationEmail({ email, code, token, name });

    return NextResponse.json({ success: true, message: 'Новый код отправлен на почту' });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Не удалось отправить код' }, { status: 400 });
  }
}
