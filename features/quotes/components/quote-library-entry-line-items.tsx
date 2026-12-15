"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { QuoteLibraryEntryKind } from "@/features/quotes/types";

import { BlockPicker } from "./quote-library-block-picker";
import type {
  EditorLineItem,
  QuoteLibraryBlockReference,
} from "./quote-library-entry-form-utils";

/** Line-item editor section for the quote library entry form. */

export function QuoteLibraryEntryLineItems({
  kind,
  idPrefix,
  isPending,
  items,
  visibleItems,
  availableBlocks,
  onUpdateItem,
  onRemoveItem,
  onAddItem,
  onAppendFromBlock,
}: {
  kind: QuoteLibraryEntryKind;
  idPrefix: string;
  isPending: boolean;
  items: EditorLineItem[];
  visibleItems: EditorLineItem[];
  availableBlocks?: ReadonlyArray<QuoteLibraryBlockReference>;
  onUpdateItem: (itemId: string, patch: Partial<EditorLineItem>) => void;
  onRemoveItem: (itemId: string) => void;
  onAddItem: () => void;
  onAppendFromBlock: (block: QuoteLibraryBlockReference) => void;
}) {
  return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium text-foreground">
              {kind === "block" ? "Saved item" : "Saved items"}
            </p>
            {kind === "package" || kind === "template" ? (
              <p className="text-xs text-muted-foreground">
                {kind === "template"
                  ? "Line items that will be pre-filled when this template is applied."
                  : "Add items manually or pull them in from a saved block."}
              </p>
            ) : null}
          </div>
          {kind === "package" || kind === "template" ? (
            <div className="flex flex-wrap gap-2">
              {availableBlocks && availableBlocks.length > 0 ? (
                <BlockPicker
                  blocks={availableBlocks}
                  disabled={isPending || visibleItems.length >= 25}
                  onSelect={onAppendFromBlock}
                />
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={onAddItem}
                disabled={isPending || visibleItems.length >= 25}
              >
                <Plus data-icon="inline-start" />
                Add item
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          {items.map((item, index) => {
            return (
              <div
                className="motion-list-item rounded-xl border border-border/70 bg-muted/60 p-4"
                data-motion-state={item.motionState}
                key={item.id}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    {kind === "package" || kind === "template" ? (
                      <>
                        <p className="text-sm font-medium text-foreground">
                          Item {index + 1}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onRemoveItem(item.id)}
                          disabled={
                            isPending ||
                            visibleItems.length === 1 ||
                            item.motionState === "exiting"
                          }
                        >
                          <Trash2 data-icon="inline-start" />
                          <span className="sr-only">Remove line item</span>
                        </Button>
                      </>
                    ) : null}
                  </div>

                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor={`${idPrefix}-description-${item.id}`}>
                        Description
                      </FieldLabel>
                      <FieldContent>
                        <Input
                          id={`${idPrefix}-description-${item.id}`}
                          maxLength={400}
                          value={item.description}
                          onChange={(event) =>
                            onUpdateItem(item.id, {
                              description: event.currentTarget.value,
                            })
                          }
                          placeholder="Window vinyl production"
                          required
                          disabled={isPending}
                        />
                      </FieldContent>
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)]">
                      <Field>
                        <FieldLabel htmlFor={`${idPrefix}-quantity-${item.id}`}>
                          Quantity
                        </FieldLabel>
                        <FieldContent>
                          <Input
                            id={`${idPrefix}-quantity-${item.id}`}
                            inputMode="numeric"
                            max="999999999"
                            type="number"
                            min="1"
                            required
                            step="1"
                            value={item.quantity}
                            onChange={(event) =>
                              onUpdateItem(item.id, {
                                quantity: event.currentTarget.value,
                              })
                            }
                            disabled={isPending}
                          />
                        </FieldContent>
                      </Field>

                      <Field>
                        <FieldLabel htmlFor={`${idPrefix}-price-${item.id}`}>
                          Unit price
                        </FieldLabel>
                        <FieldContent>
                          <Input
                            id={`${idPrefix}-price-${item.id}`}
                            inputMode="decimal"
                            type="number"
                            max="1000000"
                            min="0"
                            required
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(event) =>
                              onUpdateItem(item.id, {
                                unitPrice: event.currentTarget.value,
                              })
                            }
                            placeholder="0.00"
                            disabled={isPending}
                          />
                        </FieldContent>
                      </Field>
                    </div>
                  </FieldGroup>
                </div>
              </div>
            );
          })}
        </div>
      </div>
  );
}
