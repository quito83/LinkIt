import type { Metadata } from 'next';
import { ChainDetailView } from '@/components/chain/ChainDetailView';
import { normalizeShortCode } from '@/lib/data/seedData';
import {
  buildChainCanonicalUrl,
  buildChainOgAlt,
  buildChainOgImageUrl,
  formatChainOgDescription,
  formatChainOgTitle,
} from '@/lib/og';
import { getServerChainDetail } from '@/lib/serverData';

interface ChainPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: ChainPageProps): Promise<Metadata> {
  const { code } = await params;
  const cleanCode = normalizeShortCode(code) || code.trim();
  const detail = await getServerChainDetail(cleanCode);

  const title = formatChainOgTitle(detail, cleanCode, 'chain');
  const description = formatChainOgDescription(detail, cleanCode, 'chain');
  const canonicalUrl = buildChainCanonicalUrl(cleanCode, 'chain');
  const ogImageUrl = buildChainOgImageUrl(cleanCode, 'chain');
  const ogImageAlt = buildChainOgAlt(detail, cleanCode, 'chain');

  return {
    title: {
      absolute: title,
    },
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      siteName: 'LinkIt',
      url: canonicalUrl,
      title,
      description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: ogImageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function ChainDetailPage({ params }: ChainPageProps) {
  const { code } = await params;
  const cleanCode = normalizeShortCode(code) || code.trim();
  const initialDetail = await getServerChainDetail(cleanCode);

  return <ChainDetailView code={cleanCode} initialDetail={initialDetail} />;
}
