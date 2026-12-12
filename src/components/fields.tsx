import type { InputHTMLAttributes, ReactNode } from 'react'

type TextProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string
  value: string
  onChange(value: string): void
}

export const Text = ({ label, onChange, className = '', ...input }: TextProps) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="label">{label}</span>
    <input className="field" autoComplete="off" {...input} onChange={(e) => onChange(e.target.value)} />
  </label>
)

type NumProps = { label: string; value: number | null; onChange(value: number | null): void; className?: string; max?: number }

export const Num = ({ label, value, onChange, className = '', max }: NumProps) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="label">{label}</span>
    <input
      className="field" type="number" inputMode="numeric" min={0} max={max} step={1} value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, Math.floor(Number(e.target.value))))}
    />
  </label>
)

type SelectProps<T extends string> = { label: string; value: T; options: [T, string][]; onChange(value: T): void; className?: string }

export const Select = <T extends string>({ label, value, options, onChange, className = '' }: SelectProps<T>) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="label">{label}</span>
    <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  </label>
)

export const Alert = ({ children, tone = 'danger' }: { children: ReactNode; tone?: 'danger' | 'ok' | 'info' }) => (
  <div
    role={tone === 'danger' ? 'alert' : 'status'}
    className={`note ${{ danger: 'border-danger bg-danger-tint text-danger', ok: 'border-returned bg-returned-tint text-returned', info: 'border-sea bg-sea-tint text-sea' }[tone]} font-bold`}
  >
    {children}
  </div>
)
