import React, { useEffect, useMemo, useRef, useState } from 'react';
import usePrefersReducedMotion from '../../../hooks/common/usePrefersReducedMotion';

const NUMBER_RE = /^(\D*?)(-?[\d,]+(?:\.\d+)?)(.*)$/;

function formatNumber(value, decimals, grouped) {
  const fixed = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
  if (!grouped) return fixed;
  const [intPart, decPart] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart ? `${withCommas}.${decPart}` : withCommas;
}

/**
 * Counts numeric parts of a formatted value (e.g. "$1,234.56", "12,345") from
 * the previous value to the next one. Non-numeric strings render unchanged.
 */
const AnimatedNumber = ({
  value,
  duration = 650,
  className = '',
  style,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const text = value === null || value === undefined ? '' : String(value);
  const match = useMemo(() => text.match(NUMBER_RE), [text]);
  const target = useMemo(() => {
    if (!match) return null;
    const parsed = Number(match[2].replace(/,/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }, [match]);
  const decimals = useMemo(() => {
    if (!match || !match[2].includes('.')) return 0;
    return match[2].split('.')[1].length;
  }, [match]);
  const grouped = Boolean(match && match[2].includes(','));

  const currentRef = useRef(target ?? 0);
  const [display, setDisplay] = useState(() => target ?? 0);

  useEffect(() => {
    if (target === null) return undefined;
    if (reducedMotion) {
      currentRef.current = target;
      setDisplay(target);
      return undefined;
    }

    const from = currentRef.current;
    if (from === target) {
      setDisplay(target);
      return undefined;
    }

    const startedAt = performance.now();
    let frame = 0;
    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reducedMotion]);

  if (target === null) {
    return (
      <span className={className} style={style}>
        {text}
      </span>
    );
  }

  return (
    <span className={`motion-number ${className}`.trim()} style={style}>
      {match[1]}
      {formatNumber(display, decimals, grouped)}
      {match[3]}
    </span>
  );
};

export default AnimatedNumber;
