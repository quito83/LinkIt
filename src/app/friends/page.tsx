import type { Metadata } from 'next';
import { FriendsView } from '@/components/friends/FriendsView';

export const metadata: Metadata = {
  title: 'Friends',
  description:
    'Manage your LinkIt circle, accept friend requests, keep daily streaks alive, and pass glowing links fast.',
};

export default function FriendsPage() {
  return <FriendsView />;
}
