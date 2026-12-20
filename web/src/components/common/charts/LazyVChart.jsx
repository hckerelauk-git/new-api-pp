import React, { lazy, Suspense } from 'react';
import usePrefersReducedMotion from '../../../hooks/common/usePrefersReducedMotion';

const VChart = lazy(() =>
  import('@visactor/react-vchart').then((m) => ({ default: m.VChart })),
);

// react-vchart only reads `spec` when both `spec` and `option` are passed, so
// VChart's own entrance/update animations are configured here on the spec.
const CHART_ANIMATION = {
  animationAppear: { duration: 360, easing: 'cubicOut' },
  animationUpdate: { duration: 300, easing: 'cubicOut' },
};

const REDUCED_ANIMATION = {
  animationAppear: false,
  animationUpdate: false,
  animationEnter: false,
  animationExit: false,
};

const LazyVChart = ({ spec, ...props }) => {
  const reducedMotion = usePrefersReducedMotion();
  const mergedSpec = spec
    ? {
        ...(reducedMotion ? REDUCED_ANIMATION : CHART_ANIMATION),
        ...spec,
      }
    : spec;

  return (
    <Suspense fallback={<div className='h-full w-full' aria-hidden='true' />}>
      <VChart spec={mergedSpec} {...props} />
    </Suspense>
  );
};

export default LazyVChart;
