import React, { lazy, Suspense } from 'react';

const VChart = lazy(() =>
  import('@visactor/react-vchart').then((m) => ({ default: m.VChart })),
);

const LazyVChart = (props) => (
  <Suspense fallback={<div className='h-full w-full' aria-hidden='true' />}>
    <VChart {...props} />
  </Suspense>
);

export default LazyVChart;
