import { useState } from "react";

interface NumericInputWithButtonsProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  placeholder?: string;
  className?: string;
}

export const NumericInputWithButtons = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  placeholder,
  className = "",
}: NumericInputWithButtonsProps) => {
  const [inputValue, setInputValue] = useState(String(value));

  const handleDecrement = () => {
    const newValue = Math.max(min, value - step);
    setInputValue(String(newValue));
    onChange(newValue);
  };

  const handleIncrement = () => {
    const newValue = Math.min(max, value + step);
    setInputValue(String(newValue));
    onChange(newValue);
  };

  const handleChange = (val: string) => {
    // Always update input state
    setInputValue(val);

    // Only update config if it's a valid number in range
    if (val !== "" && !isNaN(Number(val))) {
      const num = Number(val);
      if (num >= min && num <= max) {
        onChange(num);
      }
    }
  };

  const handleBlur = (val: string) => {
    let sanitized: number;

    if (val === "" || isNaN(Number(val))) {
      // If empty or invalid, set to placeholder
      sanitized = placeholder ? Number(placeholder) : min;
    } else {
      // Clamp and round to valid range
      sanitized = Math.max(min, Math.min(max, Math.round(Number(val))));
    }

    // Update both input and parent with sanitized value
    setInputValue(String(sanitized));
    onChange(sanitized);
  };

  return (
    <div className={`flex items-center space-x-1 ${className}`}>
      <button
        type="button"
        className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-lg border border-config-input-border pb-0.5
          text-white/80 hover:border-custom-pink/70 hover:bg-custom-pink/10"
        onClick={handleDecrement}
        aria-label="Decrease value"
      >
        -
      </button>
      <input
        type="text"
        className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-center
          text-white focus:border-custom-pink/70 focus:bg-custom-pink/10"
        placeholder={placeholder}
        value={inputValue}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={(e) => handleBlur(e.target.value)}
      />
      <button
        type="button"
        className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-lg border border-config-input-border pb-0.5
          text-white/80 hover:border-custom-pink/70 hover:bg-custom-pink/10"
        onClick={handleIncrement}
        aria-label="Increase value"
      >
        +
      </button>
    </div>
  );
};
