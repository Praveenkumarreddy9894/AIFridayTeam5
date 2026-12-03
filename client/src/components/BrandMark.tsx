/** THEME_SPEC §7.1 logo mark: red 13px square + two translucent blocks, then the product name. */
export function BrandMark() {
  return (
    <span className="flex items-center gap-2">
      <span className="flex items-center gap-[3px]" aria-hidden>
        <span className="size-[13px] rounded-[3px] bg-primary" />
        <span className="size-[13px] rounded-[3px] bg-raise" />
        <span className="size-[13px] rounded-[3px] bg-line2" />
      </span>
      <span className="font-semibold tracking-tight">AI Friday · T5</span>
    </span>
  );
}
