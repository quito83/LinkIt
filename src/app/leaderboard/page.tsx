import type { Metadata } from 'next';
import { LeaderboardView } from '@/components/leaderboard/LeaderboardView';
import { detectInitialServerLanguage } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await detectInitialServerLanguage();
  const isEs = lang === 'es';
  return {
    title: isEs ? 'Rankings' : 'Leaderboard',
    description: isEs
      ? 'Explorá los rankings globales, por país y de amigos de LinkIt: Más Largas, Trotamundos y Top Jugadores.'
      : 'Explore LinkIt global, national, and friends leaderboards: Longest Chains, Globetrotters, and Top Players.',
  };
}

export default function LeaderboardPage() {
  return <LeaderboardView />;
}
