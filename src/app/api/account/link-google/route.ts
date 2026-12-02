export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAuth } from '@/lib/api-middleware';
import { verifyFirebaseIdToken } from '@/lib/firebase-verify';
import { logAudit } from '@/lib/audit';

/**
 * POST /api/account/link-google
 *
 * Links the signed-in user to the Google account they just proved ownership
 * of (Firebase ID token). Google sign-in on the login page looks users up by
 * `User.email`, so an account created with username/phone only cannot use
 * Google login until an email is linked here.
 */
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (!authResult.authorized) return authResult.response;

  const userId = authResult.session.user.id;

  try {
    const body = await request.json().catch(() => null);
    const idToken = typeof body?.idToken === 'string' ? body.idToken : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Google ID token is required' }, { status: 400 });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified.email || !verified.emailVerified) {
      return NextResponse.json(
        { error: 'Google অ্যাকাউন্টের ইমেইল যাচাই করা যায়নি।' },
        { status: 400 }
      );
    }

    const email = verified.email.trim().toLowerCase();
    const uid = verified.uid;

    const other = await db.user.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        NOT: { id: userId },
      },
      select: { id: true },
    });
    if (other) {
      return NextResponse.json(
        { error: 'এই Google ইমেইল ইতিমধ্যে অন্য একটি অ্যাকাউন্টে যুক্ত আছে।' },
        { status: 409 }
      );
    }

    await db.user.update({
      where: { id: userId },
      data: { email },
    });

    await logAudit({
      businessId: authResult.session.user.businessId,
      userId,
      action: 'LINK_GOOGLE_ACCOUNT',
      entityType: 'User',
      entityId: userId,
      details: { email, firebaseUid: uid },
    }).catch(() => {});

    return NextResponse.json({ success: true, email });
  } catch (error) {
    console.error('[link-google] failed:', error);
    return NextResponse.json(
      { error: 'Google অ্যাকাউন্ট যুক্ত করা যায়নি। আবার চেষ্টা করুন।' },
      { status: 500 }
    );
  }
}
