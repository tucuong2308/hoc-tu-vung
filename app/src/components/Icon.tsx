/** Decorative icon; `name` is a full Iconify class such as `icon-[lucide--volume-2]`. */
export function Icon({ name, class: cls = 'size-5' }: { name: string; class?: string }) {
  return <span class={`${name} ${cls} shrink-0`} aria-hidden="true" />;
}
