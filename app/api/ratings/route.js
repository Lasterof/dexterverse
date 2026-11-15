import { NextResponse } from 'next/server';
import { getImdbRatings } from '@/lib/imdbRatings';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('refresh') === '1' || searchParams.get('force') === '1';

    const data = await getImdbRatings({ forceRefresh: force, allowStale: !force });

    return NextResponse.json(
      {
        success: true,
        ratings: data?.series || {},
        updatedAt: data?.updatedAt || null
      },
      {
        headers: {
          'Cache-Control': force
            ? 'no-store'
            : 'public, s-maxage=60, stale-while-revalidate=300'
        }
      }
    );
  } catch (error) {
    console.error('[API /api/ratings] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve ratings' },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const data = await getImdbRatings({ forceRefresh: true });
    return NextResponse.json({
      success: true,
      ratings: data?.series || {},
      updatedAt: data?.updatedAt || null
    });
  } catch (error) {
    console.error('[API /api/ratings POST] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to refresh ratings' },
      { status: 500 }
    );
  }
}
