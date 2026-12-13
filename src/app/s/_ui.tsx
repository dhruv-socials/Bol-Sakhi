"use client";

import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Button, EmptyState, ErrorState, Notice, Skeleton } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import type { Centre } from "./_lib";

export const panel = "min-w-0 rounded-[18px] border border-line bg-surface p-4 sm:p-5";
export const filters = "flex flex-wrap items-end gap-3";
export const selectClass = "min-h-11 w-full rounded-[12px] border border-line-strong bg-surface px-3 text-ink focus-visible:border-neel";

export function SelectField({ label, children, ...props }: ComponentProps<"select"> & { label: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-ink-soft">{label}</label>
      <select id={id} className={selectClass} {...props}>{children}</select>
    </div>
  );
}

export function CentrePicker({ centres, value, onChange }: { centres: Centre[]; value: string; onChange: (id: string) => void }) {
  return (
    <SelectField label="Centre" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">All authorised centres</option>
      {centres.map((centre) => <option key={centre.id} value={centre.id}>{centre.code} · {centre.name}</option>)}
    </SelectField>
  );
}

export function Loading() {
  return <div role="status" className={panel}><span className="sr-only">Loading…</span><Skeleton lines={4} /></div>;
}

export function Failure({ error, reload }: { error: ApiError; reload?: () => void }) {
  if (error.status === 401) {
    return <EmptyState title="Sign in to continue" action={<Button asChild><Link href="/login">Sign in</Link></Button>} />;
  }
  return (
    <ErrorState
      title={error.status === 403 ? "Access denied" : error.status === 404 ? "Item unavailable" : "Could not load this information"}
      body={error.message}
      onRetry={reload}
      kind={error.status === 0 ? "offline" : "error"}
    />
  );
}

export function DataState<T>({ resource, children }: {
  resource: { data: T | null; error: ApiError | null; loading: boolean; reload: () => void };
  children: (data: T) => ReactNode;
}) {
  if (resource.error) return <Failure error={resource.error} reload={resource.reload} />;
  if (resource.loading) return <Loading />;
  return resource.data === null ? null : children(resource.data);
}

export function MutationMessage({ error }: { error: ApiError | null }) {
  return error && <Notice tone="danger" title={error.message} />;
}
