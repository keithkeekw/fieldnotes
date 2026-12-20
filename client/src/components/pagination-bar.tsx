import { cn } from "@/lib/utils";
import { SelectMenu } from "@/components/ui";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;
const PAGE_SIZE_DEFAULT = 25;

export { PAGE_SIZE_DEFAULT };

function pageItems(current: number, total: number): Array<number | "ellipsis-start" | "ellipsis-end"> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  if (current <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (current >= total - 2) {
    pages.add(total - 1);
    pages.add(total - 2);
    pages.add(total - 3);
  }
  const sorted = [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
  const items: Array<number | "ellipsis-start" | "ellipsis-end"> = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) {
      items.push(index === 1 ? "ellipsis-start" : "ellipsis-end");
    }
    items.push(value);
  });
  return items;
}

export function PaginationBar({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  if (totalItems === 0) return null;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(page, 1), totalPages);
  const start = (current - 1) * pageSize + 1;
  const end = Math.min(current * pageSize, totalItems);
  const items = pageItems(current, totalPages);
  const go = (next: number) => {
    if (next < 1 || next > totalPages || next === current) return;
    onPageChange(next);
  };
  const atStart = current === 1;
  const atEnd = current === totalPages;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>
          Showing {start}–{end} of {totalItems}
        </span>
        <span className="ml-1">Show</span>
        <SelectMenu
          ariaLabel="Rows per page"
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
          options={PAGE_SIZE_OPTIONS.map((size) => ({ value: String(size), label: String(size) }))}
          className="h-8 w-[4.75rem] text-xs"
        />
      </div>
      <Pagination className="mx-0 w-auto justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              aria-disabled={atStart}
              tabIndex={atStart ? -1 : undefined}
              className={cn(atStart && "pointer-events-none opacity-40")}
              onClick={(event) => {
                event.preventDefault();
                go(current - 1);
              }}
            />
          </PaginationItem>
          {items.map((item) =>
            typeof item === "number" ? (
              <PaginationItem key={item}>
                <PaginationLink
                  href="#"
                  isActive={item === current}
                  aria-label={`Go to page ${item}`}
                  onClick={(event) => {
                    event.preventDefault();
                    go(item);
                  }}
                >
                  {item}
                </PaginationLink>
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationEllipsis />
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              href="#"
              aria-disabled={atEnd}
              tabIndex={atEnd ? -1 : undefined}
              className={cn(atEnd && "pointer-events-none opacity-40")}
              onClick={(event) => {
                event.preventDefault();
                go(current + 1);
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
