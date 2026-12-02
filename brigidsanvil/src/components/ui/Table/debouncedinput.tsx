import { useRef, useState, useEffect } from "react";

// A debounced input react component
export function DebouncedInput({
  value: initialValue,
  onChange,
  debounce = 500,
  ...props
}: {
  value: string | number;
  onChange: (value: string | number) => void;
  debounce?: number;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange">) {
  const [value, setValue] = useState(initialValue);
  // Mirrors the last value handed upwards, so an incoming prop that only echoes
  // our own change does not overwrite in-progress typing.
  const lastEmittedRef = useRef(initialValue);

  useEffect(() => {
    if (initialValue === lastEmittedRef.current) {
      return;
    }

    // The value changed from the outside (eg. a filter reset), so adopt it.
    lastEmittedRef.current = initialValue;
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      lastEmittedRef.current = value;
      onChange(value);
    }, debounce);

    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <input
      {...props}
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  );
}
