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
 * Counts numeric parts of a formatted value (e.g. "$1,234.56", "12,345").
 * The first data arrival rolls from 0 to the target; later value changes
 * animate from the currently displayed value. `startDelay` lets sibling
 * numbers stagger their start. Non-numeric strings render unchanged.
 */
const AnimatedNumber = ({
  value,
  duration = 500,
  startDelay = 0,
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

  const currentRef = useRef(0);
  const hasAnimatedRef = useRef(false);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (target === null) return undefined;
    if (reducedMotion) {
      hasAnimatedRef.current = true;
      currentRef.current = target;
      setDisplay(target);
      return undefined;
    }

    // First arrival always counts up from 0, even if the initial render
    // already carried the final value.
    const from = hasAnimatedRef.current ? currentRef.current : 0;
    hasAnimatedRef.current = true;
    if (from === target) {
      currentRef.current = target;
      setDisplay(target);
      return undefined;
    }

    let frame = 0;
    let timer = 0;
    let startedAt = 0;
    const tick = (now) => {
      if (!startedAt) startedAt = now;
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

    if (startDelay > 0) {
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(tick);
      }, startDelay);
    } else {
      frame = requestAnimationFrame(tick);
    }

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, duration, startDelay, reducedMotion]);

  if (target === null) {
    return (
      <span className={className} style={style}>
        {text}
      </span>
    );
  }

  const shown = reducedMotion ? target : display;

  return (
    <span className={`motion-number ${className}`.trim()} style={style}>
      {match[1]}
      {formatNumber(shown, decimals, grouped)}
      {match[3]}
    </span>
  );
};

export default AnimatedNumber;
