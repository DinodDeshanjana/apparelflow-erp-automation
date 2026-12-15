import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function FormInput({
  label,
  name,
  type = 'text',
  value,
  onChange,
  options = [],
  placeholder = '',
  required = false,
  disabled = false,
  min,
  max,
  step,
  rows = 3,
  error = '',
  helperText = '',
}) {
  const [selectOpen, setSelectOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const selectRef = useRef(null);

  const handleToggleSelect = () => {
    if (disabled) return;
    if (!selectOpen && selectRef.current) {
      const rect = selectRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 240 && rect.top > spaceBelow);
    }
    setSelectOpen((prev) => !prev);
  };

  useEffect(() => {
    if (type !== 'select' || !selectOpen) return;
    const handleClickOutside = (e) => {
      if (selectRef.current && !selectRef.current.contains(e.target)) {
        setSelectOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setSelectOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [type, selectOpen]);

  const baseClass =
    'w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border rounded-xl text-slate-900 placeholder-slate-400 transition-colors focus:outline-none focus:bg-white focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 disabled:bg-slate-100 disabled:text-slate-500';
  const borderClass = error ? 'border-rose-400' : 'border-slate-200';

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'object' ? opt : { value: opt, label: opt }
  );
  const selectedOption = normalizedOptions.find((o) => String(o.value) === String(value));

  return (
    <div>
      {label && (
        <label
          htmlFor={name}
          className="block text-xs font-semibold text-slate-600 mb-1.5"
        >
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}

      {type === 'select' ? (
        <div className="relative" ref={selectRef}>
          <button
            id={name}
            type="button"
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={selectOpen}
            onClick={handleToggleSelect}
            className={`${baseClass} ${borderClass} flex items-center justify-between text-left ${
              selectOpen ? 'bg-white ring-2 ring-orange-400/30 border-orange-400' : ''
            }`}
          >
            <span className={`truncate ${selectedOption ? 'text-slate-900' : 'text-slate-400'}`}>
              {selectedOption ? selectedOption.label : placeholder || 'Select an option'}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 shrink-0 ml-2 transition-transform ${
                selectOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {selectOpen && (
            <div
              role="listbox"
              className={`absolute left-0 right-0 bg-white rounded-2xl border border-slate-100 shadow-[0_12px_32px_rgba(15,23,42,0.14)] py-1.5 z-50 max-h-56 overflow-y-auto ${
                openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
              }`}
            >
              {normalizedOptions.length === 0 ? (
                <div className="px-3.5 py-2 text-xs text-slate-400">No options available</div>
              ) : (
                normalizedOptions.map((opt) => {
                  const isSelected = String(opt.value) === String(value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange({ target: { name, value: opt.value } });
                        setSelectOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors ${
                        isSelected
                          ? 'bg-orange-50 text-orange-600 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-orange-500 shrink-0 ml-2" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      ) : type === 'textarea' ? (
        <textarea
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          rows={rows}
          className={`${baseClass} ${borderClass}`}
        />
      ) : (
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          className={`${baseClass} ${borderClass}`}
        />
      )}

      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      {!error && helperText && (
        <p className="mt-1 text-xs text-slate-400">{helperText}</p>
      )}
    </div>
  );
}
