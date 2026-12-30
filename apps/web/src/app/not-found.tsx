import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <EmptyState
        icon={Compass}
        title="This page doesn’t exist"
        text="The link may be old or mistyped."
        action={{ label: 'Browse webseries', href: '/browse' }}
      />
    </div>
  );
}
