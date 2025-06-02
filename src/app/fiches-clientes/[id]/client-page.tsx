'use client';

import { Suspense } from 'react';
import ClientDetail from './index';
import Loading from '@/app/loading';

type ClientPageProps = {
  params: {
    id: string;
  };
};

export default function ClientPage({ params }: ClientPageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <ClientDetail params={{ id: params.id }} />
    </Suspense>
  );
}
