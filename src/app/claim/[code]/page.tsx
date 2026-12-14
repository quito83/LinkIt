import type { Metadata } from 'next';
import { ClaimLinkView } from '@/components/chain/ClaimLinkView';
import { normalizeShortCode } from '@/lib/data/seedData';
import {
  buildChainCanonicalUrl,
  buildChainOgAlt,
  buildChainOgImageUrl,
  formatChainOgDescription,
  formatChainOgTitle,
} from '@/lib/og';
import { getServerChainDetail } from '@/lib/serverData';

interface ClaimPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: ClaimPageProps): Promise<Metadata> {
  const { code } = await params;
  const cleanCode = normalizeShortCode(code) || code.trim();
  const detail = await getServerChainDetail(cleanCode);

  const title = formatChainOgTitle(detail, cleanCode, 'claim');
  const description = formatChainOgDescription(detail, cleanCode, 'claim');
  const canonicalUrl = buildChainCanonicalUrl(cleanCode, 'claim');
  const ogImageUrl = buildChainOgImageUrl(cleanCode, 'claim');
  const ogImageAlt = buildChainOgAlt(detail, cleanCode, 'claim');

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

export default async function ClaimLinkPage({ params }: ClaimPageProps) {
  const { code } = await params;
  const cleanCode = normalizeShortCode(code) || code.trim();
  const initialDetail = await getServerChainDetail(cleanCode);

  return <ClaimLinkView code={cleanCode} initialDetail={initialDetail} />;
}
