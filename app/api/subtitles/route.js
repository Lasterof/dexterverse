import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const imdb = searchParams.get('imdb') || '';
  const season = searchParams.get('season') || '';
  const episode = searchParams.get('episode') || '';

  if (!imdb) {
    return NextResponse.json({ ru: [], en: [] });
  }

  const rawId = imdb.replace(/^tt/, '');

  try {
    let query = `imdbid-${rawId}`;
    if (season && episode) {
      query += `/season-${season}/episode-${episode}`;
    }

    const res = await fetch(`https://rest.opensubtitles.org/search/${query}`, {
      headers: {
        'User-Agent': 'TemporaryUserAgent'
      },
      next: { revalidate: 86400 }
    });

    if (!res.ok) {
      return NextResponse.json({ ru: [], en: [] });
    }

    const data = await res.json();
    if (!Array.isArray(data)) {
      return NextResponse.json({ ru: [], en: [] });
    }

    const ru = data
      .filter((s) => s.SubLanguageID === 'rus' || s.LanguageName?.toLowerCase() === 'russian')
      .slice(0, 5)
      .map((s) => ({
        id: s.IDSubtitleFile,
        lang: 'Русский',
        fileName: s.SubFileName || 'subtitles_ru.srt',
        downloadUrl: s.SubDownloadLink || s.ZipDownloadLink,
      }));

    const en = data
      .filter((s) => s.SubLanguageID === 'eng' || s.LanguageName?.toLowerCase() === 'english')
      .slice(0, 5)
      .map((s) => ({
        id: s.IDSubtitleFile,
        lang: 'English',
        fileName: s.SubFileName || 'subtitles_en.srt',
        downloadUrl: s.SubDownloadLink || s.ZipDownloadLink,
      }));

    return NextResponse.json({ ru, en });
  } catch (err) {
    return NextResponse.json({ ru: [], en: [] });
  }
}
