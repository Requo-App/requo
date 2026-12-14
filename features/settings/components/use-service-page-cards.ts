"use client";

import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";

import {
  maxInquiryPageCards,
  type InquiryPageCard,
} from "@/features/inquiries/page-config";
import { prefixedId } from "@/lib/ids";

/** Supporting-card operations for the service page form. */
export function useServicePageCards({
  cards,
  initialCardsSerialized,
  prefersReducedMotion,
  setCards,
}: {
  cards: InquiryPageCard[];
  initialCardsSerialized: string;
  prefersReducedMotion: boolean;
  setCards: (updater: (current: InquiryPageCard[]) => InquiryPageCard[]) => void;
}) {
  const hasReachedCardLimit = cards.length >= maxInquiryPageCards;

  function updateCard(
    cardId: string,
    key: keyof InquiryPageCard,
    nextValue: string,
  ) {
    setCards((currentCards) =>
      currentCards.map((card) =>
        card.id === cardId ? { ...card, [key]: nextValue } : card,
      ),
    );
  }

  function removeCard(cardId: string) {
    setCards((currentCards) => currentCards.filter((card) => card.id !== cardId));
  }

  function addCard() {
    if (hasReachedCardLimit) {
      return;
    }

    setCards((currentCards) => [
      ...currentCards,
      {
        id: prefixedId("card"),
        title: "",
        description: "",
        icon: "details",
      },
    ]);
  }

  function handleCardDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    setCards((currentCards) => {
      const activeIndex = currentCards.findIndex((card) => card.id === active.id);
      const overIndex = currentCards.findIndex((card) => card.id === over.id);

      if (activeIndex < 0 || overIndex < 0) {
        return currentCards;
      }

      return arrayMove(currentCards, activeIndex, overIndex);
    });
  }


  return {
    addCard,
    handleCardDragEnd,
    hasReachedCardLimit,
    removeCard,
    updateCard,
  };
}
