import type { Metadata } from 'next';
import { LeaderboardView } from '@/components/leaderboard/LeaderboardView';

export const metadata: Metadata = {
  title: 'Leaderboard',
  description:
    'Explore LinkIt global, national, and friends leaderboards: Longest Chains, Globetrotters, and Top Players.',
};

export default function LeaderboardPage() {
  return <LeaderboardView />;
}
