import { EmptyState } from '@/components/EmptyState';

export default function NotFound() {
  return (
    <div className="wrap py-16 sm:py-24">
      <h1 className="text-[clamp(72px,20vw,160px)] leading-[0.9]">Cut.</h1>
      <div className="mt-10">
        <EmptyState
          title="This page doesn’t exist"
          text="The link may be old or mistyped."
          action={{ label: 'See all videos', href: '/browse' }}
        />
      </div>
    </div>
  );
}
