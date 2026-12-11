// SmoothUI Duration Picker, MIT. See public/licenses/SmoothUI-MIT.txt.
"use client";

import { cn } from "cn";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

export type DurationUnit = "hours" | "minutes" | "seconds";

export interface DurationPickerProps {
  /** Additional CSS classes */
  className?: string;
  /** Default value (uncontrolled) in seconds */
  defaultValue?: number;
  /** Disable all interaction */
  disabled?: boolean;
  /** Visible label rendered above the picker */
  label?: string;
  groupLabel?: string;
  unitLabel?: (unit: DurationUnit) => string;
  segmentLabel?: (unit: DurationUnit) => string;
  invalidSegment?: DurationUnit;
  onInvalidSegment?: (unit: DurationUnit) => void;
  /** Maximum total duration in seconds */
  max?: number;
  /** Minimum total duration in seconds */
  min?: number;
  /** Called whenever the duration changes, with the new value in seconds */
  onValueChange?: (value: number) => void;
  /** Enable horizontal pointer drag to scrub a segment's value */
  scrub?: boolean;
  /** Increment applied per arrow key press, in the focused unit's own scale */
  step?: number;
  /** Which unit segments to render, most-significant first */
  units?: DurationUnit[];
  /** Controlled value in seconds */
  value?: number;
}

const UNIT_ORDER: DurationUnit[] = ["hours", "minutes", "seconds"];
const UNIT_DIVISOR: Record<DurationUnit, number> = {
  hours: 3600,
  minutes: 60,
  seconds: 1,
};
const UNIT_LABEL: Record<DurationUnit, string> = {
  hours: "hour",
  minutes: "minute",
  seconds: "second",
};

const DEFAULT_UNITS: DurationUnit[] = ["hours", "minutes", "seconds"];
const DEFAULT_MIN = 0;
const DEFAULT_MAX = 359_999;
const DEFAULT_STEP = 1;
const SHIFT_MULTIPLIER = 10;
const PAGE_STEP_MULTIPLIER = 5;
const TYPE_BUFFER_TIMEOUT_MS = 600;
const PX_PER_DRAG_STEP = 6;
const DIGIT_HEIGHT = 24;
const DIGIT_ROLL_DISTANCE = 12;
const DIGIT_KEY_PATTERN = /^[0-9]$/;

const PAD_FORMATTER = new Intl.NumberFormat(undefined, {
  minimumIntegerDigits: 2,
  useGrouping: false,
  numberingSystem: "latn",
});

const clamp = (val: number, min: number, max: number) =>
  Math.min(Math.max(val, min), max);

const sortUnits = (units: DurationUnit[]): DurationUnit[] => {
  const sorted = UNIT_ORDER.filter((unit) => units.includes(unit));
  return sorted.length > 0 ? sorted : DEFAULT_UNITS;
};

const decomposeDuration = (
  totalSeconds: number,
  units: DurationUnit[]
): number[] => {
  let remaining = Math.max(0, Math.trunc(totalSeconds));
  const values: number[] = [];
  for (const unit of units) {
    const divisor = UNIT_DIVISOR[unit];
    const segmentValue = Math.floor(remaining / divisor);
    values.push(segmentValue);
    remaining -= segmentValue * divisor;
  }
  return values;
};

const getSegmentMax = (
  index: number,
  units: DurationUnit[],
  overallMax: number
): number => {
  if (index === 0) {
    return Math.floor(overallMax / UNIT_DIVISOR[units[0]]);
  }
  const higherDivisor = UNIT_DIVISOR[units[index - 1]];
  const thisDivisor = UNIT_DIVISOR[units[index]];
  return Math.floor(higherDivisor / thisDivisor) - 1;
};

const pluralize = (count: number, unit: DurationUnit) =>
  `${count} ${UNIT_LABEL[unit]}${count === 1 ? "" : "s"}`;

/** Formats a duration in seconds into a padded, colon-separated string for the given units. */
export const formatDuration = (
  totalSeconds: number,
  units: DurationUnit[] = DEFAULT_UNITS
): string => {
  const sortedUnits = sortUnits(units);
  const values = decomposeDuration(totalSeconds, sortedUnits);
  return values.map((value) => PAD_FORMATTER.format(value)).join(":");
};

interface AnimatedDigitProps {
  char: string;
  reduceMotion: boolean;
}

const AnimatedDigit = ({ char, reduceMotion }: AnimatedDigitProps) => (
  <span
    className="relative inline-block w-[0.62em] text-center"
    style={{ height: DIGIT_HEIGHT }}
  >
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span
        animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
        className="absolute inset-0 flex items-center justify-center"
        exit={
          reduceMotion
            ? { opacity: 0, transition: { duration: 0 } }
            : { opacity: 0, y: DIGIT_ROLL_DISTANCE }
        }
        initial={
          reduceMotion
            ? { opacity: 1, y: 0 }
            : { opacity: 0, y: -DIGIT_ROLL_DISTANCE }
        }
        key={char}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { bounce: 0.1, duration: 0.25, type: "spring" }
        }
      >
        {char}
      </motion.span>
    </AnimatePresence>
  </span>
);

interface TypingState {
  index: number;
  text: string;
}

const DurationPicker = ({
  className,
  value: controlledValue,
  defaultValue = 0,
  onValueChange,
  units = DEFAULT_UNITS,
  min = DEFAULT_MIN,
  max = DEFAULT_MAX,
  step = DEFAULT_STEP,
  scrub = true,
  disabled = false,
  label,
  groupLabel = "Duration",
  unitLabel,
  segmentLabel,
  invalidSegment,
  onInvalidSegment,
}: DurationPickerProps) => {
  const shouldReduceMotion = useReducedMotion();
  const labelId = useId();
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState(
    clamp(defaultValue, min, max)
  );
  const value = isControlled ? controlledValue : internalValue;

  const sortedUnits = useMemo(() => sortUnits(units), [units]);
  const values = useMemo(
    () => decomposeDuration(value, sortedUnits),
    [value, sortedUnits]
  );

  const segmentRefs = useRef<(HTMLInputElement | null)[]>([]);
  const dragStateRef = useRef<{
    index: number;
    pointerId: number;
    startX: number;
    startY: number;
    startValue: number;
    scrubbing: boolean;
  } | null>(null);
  const typingRef = useRef<TypingState | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  const setTotal = useCallback(
    (next: number) => {
      const clamped = clamp(Math.round(next), min, max);
      if (!isControlled) {
        setInternalValue(clamped);
      }
      onValueChange?.(clamped);
    },
    [isControlled, min, max, onValueChange]
  );

  const commitSegmentValue = useCallback(
    (index: number, rawValue: number) => {
      const divisor = UNIT_DIVISOR[sortedUnits[index]];
      const currentValues = decomposeDuration(value, sortedUnits);
      const delta = (rawValue - currentValues[index]) * divisor;
      setTotal(value + delta);
    },
    [sortedUnits, value, setTotal]
  );

  const clearTypingTimeout = useCallback(() => {
    if (typingTimeoutRef.current !== undefined) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = undefined;
    }
  }, []);

  useEffect(() => clearTypingTimeout, [clearTypingTimeout]);

  const focusSegment = useCallback((index: number) => {
    segmentRefs.current[index]?.focus();
  }, []);

  const commitTyped = useCallback(
    (index: number, text: string, advance: boolean) => {
      typingRef.current = null;
      clearTypingTimeout();
      const number = Number.parseInt(text, 10);
      if (onInvalidSegment && (!Number.isFinite(number) || number > getSegmentMax(index, sortedUnits, max))) {
        onInvalidSegment(sortedUnits[index]);
        return;
      }
      commitSegmentValue(index, number);
      if (advance) {
        focusSegment(index + 1);
      }
    },
    [commitSegmentValue, clearTypingTimeout, focusSegment, max, sortedUnits, onInvalidSegment]
  );

  const handleDigit = useCallback(
    (index: number, digit: string) => {
      const isLast = index === sortedUnits.length - 1;
      const { current } = typingRef;
      clearTypingTimeout();

      if (current && current.index === index && current.text.length === 1) {
        commitTyped(index, current.text + digit, !isLast);
        return;
      }

      typingRef.current = { index, text: digit };
      commitSegmentValue(index, Number.parseInt(digit, 10));
      typingTimeoutRef.current = setTimeout(() => {
        typingRef.current = null;
        if (!isLast) {
          focusSegment(index + 1);
        }
      }, TYPE_BUFFER_TIMEOUT_MS);
    },
    [sortedUnits, clearTypingTimeout, commitTyped, commitSegmentValue, focusSegment]
  );

  const handleSegmentKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>, index: number) => {
      if (disabled || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) {
        return;
      }
      const unit = sortedUnits[index];
      const divisor = UNIT_DIVISOR[unit];
      const multiplier = event.shiftKey ? SHIFT_MULTIPLIER : 1;

      if (DIGIT_KEY_PATTERN.test(event.key)) {
        event.preventDefault();
        handleDigit(index, event.key);
        return;
      }

      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "ArrowRight", "ArrowLeft"].includes(event.key)) {
        typingRef.current = null;
        clearTypingTimeout();
      }
      switch (event.key) {
        case "ArrowUp":
          event.preventDefault();
          setTotal(value + step * multiplier * divisor);
          break;
        case "ArrowDown":
          event.preventDefault();
          setTotal(value - step * multiplier * divisor);
          break;
        case "PageUp":
          event.preventDefault();
          setTotal(value + step * PAGE_STEP_MULTIPLIER * divisor);
          break;
        case "PageDown":
          event.preventDefault();
          setTotal(value - step * PAGE_STEP_MULTIPLIER * divisor);
          break;
        case "Home":
          event.preventDefault();
          commitSegmentValue(index, 0);
          break;
        case "End":
          event.preventDefault();
          commitSegmentValue(index, getSegmentMax(index, sortedUnits, max));
          break;
        case "ArrowRight":
          event.preventDefault();
          focusSegment(index + 1);
          break;
        case "ArrowLeft":
          event.preventDefault();
          focusSegment(index - 1);
          break;
        default:
          break;
      }
    },
    [
      disabled,
      sortedUnits,
      step,
      value,
      max,
      setTotal,
      commitSegmentValue,
      focusSegment,
      handleDigit,
      clearTypingTimeout,
    ]
  );

  const handleSegmentBlur = useCallback(
    (index: number) => {
      if (typingRef.current?.index === index) {
        clearTypingTimeout();
        typingRef.current = null;
      }
    },
    [clearTypingTimeout]
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLSpanElement>, index: number) => {
      if (!scrub || disabled || event.button !== 0 || !event.isPrimary) {
        return;
      }
      dragStateRef.current = {
        index,
        pointerId: event.pointerId,
        startValue: value,
        startX: event.clientX,
        startY: event.clientY,
        scrubbing: false,
      };
    },
    [scrub, disabled, value]
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLSpanElement>) => {
      const drag = dragStateRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }
      const deltaX = event.clientX - drag.startX;
      if (!drag.scrubbing) {
        if (Math.abs(deltaX) < PX_PER_DRAG_STEP || Math.abs(deltaX) <= Math.abs(event.clientY - drag.startY)) {
          return;
        }
        drag.scrubbing = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraggingIndex(drag.index);
        clearTypingTimeout();
        typingRef.current = null;
      }
      const divisor = UNIT_DIVISOR[sortedUnits[drag.index]];
      const deltaSteps = Math.round(deltaX / PX_PER_DRAG_STEP);
      setTotal(drag.startValue + deltaSteps * step * divisor);
    },
    [sortedUnits, step, setTotal, clearTypingTimeout]
  );

  const handlePointerUp = useCallback(() => {
    dragStateRef.current = null;
    setDraggingIndex(null);
  }, []);

  return (
    <div className={cn("inline-flex flex-col gap-1.5", className)}>
      {label ? (
        <span
          className="font-medium text-muted-foreground text-xs"
          id={labelId}
        >
          {label}
        </span>
      ) : null}
      <div
        aria-label={label ? undefined : groupLabel}
        aria-labelledby={label ? labelId : undefined}
        className={cn(
          "duration-segments",
          disabled && "opacity-50"
        )}
        role="group"
      >
        {sortedUnits.map((unit, index) => {
          const text = PAD_FORMATTER.format(values[index]);
          const isDragging = draggingIndex === index;
          return (
            <span className="duration-segment" key={unit}>
              <span className="duration-unit" aria-hidden="true">{unitLabel?.(unit) ?? UNIT_LABEL[unit]}</span>
              <span
                className={cn(
                  "duration-entry",
                  isDragging && "is-scrubbing",
                )}
                data-invalid={invalidSegment === unit || undefined}
                onPointerDown={(event) => handlePointerDown(event, index)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onLostPointerCapture={event => {
                  if (event.target === event.currentTarget) handlePointerUp();
                }}
              >
                <span aria-hidden="true" className="duration-digits">
                  {text.split("").map((char, charIndex) => (
                    <AnimatedDigit
                      char={char}
                      key={charIndex}
                      reduceMotion={Boolean(shouldReduceMotion)}
                    />
                  ))}
                </span>
                <input type="text" inputMode="numeric" autoComplete="off" disabled={disabled}
                  role="spinbutton" value={text} className="duration-keyboard"
                  aria-label={segmentLabel?.(unit) ?? UNIT_LABEL[unit]}
                  aria-valuemax={getSegmentMax(index, sortedUnits, max)} aria-valuemin={0}
                  aria-valuenow={values[index]} aria-valuetext={unitLabel ? undefined : pluralize(values[index], unit)}
                  aria-invalid={invalidSegment === unit || undefined}
                  ref={el => { segmentRefs.current[index] = el; }}
                  onFocus={event => event.currentTarget.select()}
                  onBlur={() => handleSegmentBlur(index)}
                  onKeyDown={event => handleSegmentKeyDown(event, index)}
                  onChange={event => {
                    const input = event.nativeEvent as InputEvent;
                    const next = event.currentTarget.value;
                    if (input.inputType === "insertText" && input.data && DIGIT_KEY_PATTERN.test(input.data)) {
                      handleDigit(index, input.data);
                    } else if (/^[0-9]{1,2}$/.test(next)) {
                      commitTyped(index, next, false);
                    } else {
                      onInvalidSegment?.(unit);
                    }
                  }}
                />
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
};

export default DurationPicker;
