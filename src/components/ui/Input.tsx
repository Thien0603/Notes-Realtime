"use client";

import * as React from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerClassName?: string;
}

/**
 * Truong nhap lieu chuan 6px radius, border hairline va focus halo Cobalt Ink.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      label,
      hint,
      error,
      leftIcon,
      rightSlot,
      id,
      className = "",
      containerClassName = "",
      ...props
    },
    ref,
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [errorId, hintId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={containerClassName}>
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs font-semibold tracking-[0.02em] text-[var(--color-ink-secondary)]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 inline-flex items-center text-[var(--color-ink-muted)]"
            >
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={[
              "w-full rounded-[6px] border bg-[var(--color-surface)] py-2 text-sm text-[var(--color-ink-primary)]",
              "placeholder:text-[var(--color-ink-muted)]",
              "transition-[border-color,box-shadow,background-color] duration-150 [transition-timing-function:var(--ease-desk)]",
              "focus:outline-none focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_var(--color-focus-halo)]",
              "disabled:opacity-[0.48] disabled:cursor-not-allowed",
              error
                ? "border-[var(--color-danger)] focus:border-[var(--color-danger)]"
                : "border-[var(--color-border)]",
              leftIcon ? "pl-9" : "pl-3",
              rightSlot ? "pr-10" : "pr-3",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            {...props}
          />
          {rightSlot && (
            <span className="absolute right-2 inline-flex items-center">
              {rightSlot}
            </span>
          )}
        </div>
        {error && (
          <p
            id={errorId}
            role="alert"
            className="mt-1.5 text-xs font-medium text-[var(--color-danger)]"
          >
            {error}
          </p>
        )}
        {!error && hint && (
          <p id={hintId} className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
            {hint}
          </p>
        )}
      </div>
    );
  },
);

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      label,
      hint,
      error,
      id,
      className = "",
      containerClassName = "",
      ...props
    },
    ref,
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className={containerClassName}>
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs font-semibold tracking-[0.02em] text-[var(--color-ink-secondary)]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={[
            "w-full rounded-[6px] border bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink-primary)]",
            "placeholder:text-[var(--color-ink-muted)]",
            "transition-[border-color,box-shadow] duration-150 [transition-timing-function:var(--ease-desk)]",
            "focus:outline-none focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_var(--color-focus-halo)]",
            "disabled:opacity-[0.48] disabled:cursor-not-allowed",
            error
              ? "border-[var(--color-danger)]"
              : "border-[var(--color-border)]",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...props}
        />
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger)]">
            {error}
          </p>
        )}
        {!error && hint && (
          <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">{hint}</p>
        )}
      </div>
    );
  },
);
