"use client";

import { useMemo, useState } from "react";
import { Layers } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatQuoteMoney } from "@/features/quotes/utils";

import type { QuoteLibraryBlockReference } from "./quote-library-entry-form-utils";

/** Block picker popover: adds a saved block's line items to the entry. */

export function BlockPicker({
  blocks,
  disabled,
  onSelect,
}: {
  blocks: ReadonlyArray<QuoteLibraryBlockReference>;
  disabled: boolean;
  onSelect: (block: QuoteLibraryBlockReference) => void;
}) {
  const [open, setOpen] = useState(false);
  const sortedBlocks = useMemo(
    () => [...blocks].sort((a, b) => a.name.localeCompare(b.name)),
    [blocks],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button disabled={disabled} type="button" variant="outline">
          <Layers data-icon="inline-start" />
          Add from block
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(20rem,calc(100vw-1rem))] p-0"
      >
        <Command>
          <CommandInput placeholder="Search blocks" />
          <CommandList>
            <CommandEmpty>No blocks match.</CommandEmpty>
            <CommandGroup heading="Saved blocks">
              {sortedBlocks.map((block) => {
                const itemCount = block.items.length;

                return (
                  <CommandItem
                    key={block.id}
                    keywords={[block.name]}
                    onSelect={() => {
                      onSelect(block);
                      setOpen(false);
                    }}
                    value={block.id}
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-medium text-foreground">
                        {block.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                      {formatQuoteMoney(block.totalInCents, block.currency)}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

