"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  CircleDot,
  Clock3,
  FileText,
  Globe,
  Inbox,
  Phone,
  Plus,
  Search,
  SendHorizontal,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";

import { quoteLineItems } from "@/components/marketing/marketing-feature-mocks-quotes";
import {
  MockAvatar,
  MockBadge,
  MockButton,
  MockCardHeader,
  mockMonoClassName,
  mockSecondaryClassName,
  mockTitleClassName,
  type MockBadgeTone,
} from "@/components/marketing/marketing-mock-primitives";
import { cn } from "@/lib/utils";

export type WorkflowPreviewId =
  | "inquiries"
  | "quotes"
  | "followUps"
  | "accepted";

const inquiries = [
  {
    name: "Sarah Jenkins",
    initials: "SJ",
    service: "Kitchen remodel",
    time: "2m ago",
    status: { tone: "info" as MockBadgeTone, label: "New", icon: CircleDot },
    source: { label: "Web form", icon: Globe },
  },
  {
    name: "Leo Park",
    initials: "LP",
    service: "Custom bookshelves",
    time: "1h ago",
    status: { tone: "highlight" as MockBadgeTone, label: "Quoted", icon: FileText },
    source: { label: "Phone", icon: Phone },
  },
  {
    name: "Maya Fields",
    initials: "MF",
    service: "Hardwood refinishing",
    time: "Yesterday",
    status: { tone: "warning" as MockBadgeTone, label: "Waiting", icon: Clock3 },
    source: { label: "Referral", icon: Users },
  },
] as const;

const followUps = [
  {
    title: "Follow up on kitchen quote",
    customer: "Sarah Jenkins",
    quoteId: "Q-1048",
    amount: "$8,220",
    primary: true,
  },
  {
    title: "Check in on bookshelves",
    customer: "Leo Park",
    quoteId: "Q-1049",
    amount: "$5,120",
    primary: false,
  },
] as const;

const libraryRows = [
  { name: "Cabinet install", total: "$4,480" },
  { name: "Stone countertop", total: "$3,740" },
  { name: "Finish carpentry", total: "$1,250" },
  { name: "Tile backsplash", total: "$1,680" },
  { name: "Sink + faucet", total: "$890" },
  { name: "Lighting update", total: "$1,140" },
] as const;

const quoteActivity = ["Sent", "Viewed", "Accepted"] as const;

function useCycle(playing: boolean, length: number, interval: number) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!playing || length <= 1) {
      return;
    }

    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % length),
      interval,
    );

    return () => window.clearInterval(timer);
  }, [interval, length, playing]);

  return index;
}

function SceneFrame({
  back,
  children,
}: {
  back: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-full w-full font-sans text-left select-none"
      inert
    >
      <div className="marketing-scene-backdrop absolute inset-y-0 right-0 left-[8%] overflow-hidden p-4 sm:left-[12%]">
        {back}
      </div>
      <div className="relative z-10 flex h-full w-[88%] max-w-[34rem] items-end sm:w-[84%]">
        <div className="marketing-mock-card flex w-full flex-col">
          {children}
        </div>
      </div>
    </div>
  );
}

function BackHeader({
  icon: Icon,
  title,
  meta,
}: {
  icon: LucideIcon;
  title: string;
  meta: string;
}) {
  return (
    <div className="flex items-center gap-2 text-[11px] leading-4 font-medium text-muted-foreground">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">{title}</span>
      <span className="ml-auto shrink-0 text-[10px] leading-4 tabular-nums opacity-80">
        {meta}
      </span>
    </div>
  );
}

function SkeletonBar({
  className,
  delay = 0,
  playing,
}: {
  className?: string;
  delay?: number;
  playing: boolean;
}) {
  return (
    <motion.div
      animate={playing ? { opacity: [0.35, 0.75, 0.35] } : { opacity: 0.55 }}
      aria-hidden="true"
      className={cn("h-1.5 rounded-full bg-foreground/10", className)}
      initial={false}
      transition={
        playing
          ? { delay, duration: 2.4, ease: "easeInOut", repeat: Infinity }
          : { duration: 0 }
      }
    />
  );
}

function IntakeBackdrop({ playing }: { playing: boolean }) {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <BackHeader icon={Inbox} meta="3 channels" title="Today's intake" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        {["Web form", "Phone", "Referral"].map((channel, index) => (
          <div
            className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border/50 bg-card/50 px-2.5 py-2"
            key={channel}
          >
            <span
              aria-hidden="true"
              className="size-6 shrink-0 rounded-full bg-foreground/10"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <SkeletonBar
                className="w-2/3"
                delay={index * 0.15}
                playing={playing}
              />
              <SkeletonBar
                className="w-1/2"
                delay={index * 0.15 + 0.1}
                playing={playing}
              />
            </div>
            <span className="shrink-0 text-[10px] leading-4 text-muted-foreground">
              {channel}
            </span>
          </div>
        ))}
        <div className="flex flex-col gap-2 pt-1">
          <SkeletonBar className="w-11/12" delay={0.45} playing={playing} />
          <SkeletonBar className="w-4/5" delay={0.6} playing={playing} />
          <SkeletonBar className="w-2/3" delay={0.75} playing={playing} />
        </div>
      </div>
    </div>
  );
}

function InquiriesPreview({ playing }: { playing: boolean }) {
  const selected = useCycle(playing, inquiries.length, 1500);

  return (
    <SceneFrame back={<IntakeBackdrop playing={playing} />}>
      <MockCardHeader
        action={<MockButton icon={Plus}>Quick-add inquiry</MockButton>}
        title="Inquiries"
      />
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4 py-2">
        <div className="flex min-w-0 items-center gap-3 overflow-hidden text-[0.6875rem] leading-4 font-medium">
          {["All", "New", "Quoted", "Waiting"].map((filter, index) => (
            <span
              className={cn(
                "shrink-0",
                index === 0 ? "text-foreground" : "text-muted-foreground",
              )}
              key={filter}
            >
              {filter}
            </span>
          ))}
        </div>
        <Search
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </div>
      <div className="flex flex-col divide-y divide-border/60">
        {inquiries.map((inquiry, index) => {
          const isSelected = index === selected;
          const SourceIcon = inquiry.source.icon;

          return (
            <div
              className="relative flex min-w-0 items-center gap-3 px-4 py-2"
              key={inquiry.name}
            >
              <motion.span
                aria-hidden="true"
                animate={{ opacity: isSelected ? 1 : 0 }}
                className="pointer-events-none absolute inset-0 bg-foreground/[0.045]"
                initial={false}
                transition={{ duration: 0.35, ease: "easeOut" }}
              />
              <motion.span
                aria-hidden="true"
                animate={{ opacity: isSelected ? 1 : 0 }}
                className="pointer-events-none absolute inset-y-0 left-0 w-[2px] bg-primary"
                initial={false}
                transition={{ duration: 0.35, ease: "easeOut" }}
              />
              <MockAvatar className="relative" initials={inquiry.initials} />
              <div className="relative flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn(mockTitleClassName, "min-w-0")}>
                    {inquiry.name}
                  </p>
                  <MockBadge
                    icon={inquiry.status.icon}
                    label={inquiry.status.label}
                    tone={inquiry.status.tone}
                  />
                </div>
                <p className={cn(mockSecondaryClassName, "min-w-0")}>
                  {inquiry.service}
                </p>
                <div className="flex min-w-0 items-center justify-between gap-2 text-[0.6875rem] leading-4 text-muted-foreground">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <SourceIcon aria-hidden="true" className="size-3 shrink-0" />
                    <span className="truncate">{inquiry.source.label}</span>
                  </span>
                  <span className={cn(mockMonoClassName, "shrink-0")}>
                    {inquiry.time}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
}

function QuoteBackdrop({ playing }: { playing: boolean }) {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <BackHeader icon={Sparkles} meta="6 items" title="Pricing library" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        {libraryRows.map((row, index) => (
          <div
            className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/50 px-2.5 py-2"
            key={row.name}
          >
            <span className="truncate text-[11px] leading-4 text-muted-foreground">
              {row.name}
            </span>
            <span className="shrink-0 font-mono text-[10px] leading-4 tabular-nums text-muted-foreground/80">
              {row.total}
            </span>
            <SkeletonBar
              className="hidden w-8 sm:block"
              delay={index * 0.2}
              playing={playing}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function QuotePreview({ playing }: { playing: boolean }) {
  const activeItem = useCycle(playing, quoteLineItems.length, 2200);

  return (
    <SceneFrame back={<QuoteBackdrop playing={playing} />}>
      <MockCardHeader
        action={<MockButton icon={SendHorizontal}>Send quote</MockButton>}
        title="Quote Q-1048"
      />
      <div className="flex shrink-0 items-center gap-2.5 border-b border-border/60 px-4 py-3">
        <MockAvatar initials="SJ" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className={cn(mockTitleClassName, "min-w-0")}>Sarah Jenkins</p>
            <MockBadge icon={FileText} label="Draft" tone="neutral" />
          </div>
          <p className={cn(mockSecondaryClassName, "min-w-0")}>
            Kitchen remodel
          </p>
        </div>
      </div>
      <div className="flex flex-col divide-y divide-border/60">
        {quoteLineItems.map((item, index) => {
          const highlighted = index === activeItem;

          return (
            <div
              className="relative flex min-w-0 items-center justify-between gap-3 px-4 py-2.5"
              key={item.description}
            >
              <motion.span
                aria-hidden="true"
                animate={{ opacity: highlighted ? 1 : 0 }}
                className="pointer-events-none absolute inset-0 bg-foreground/[0.045]"
                initial={false}
                transition={{ duration: 0.35, ease: "easeOut" }}
              />
              <div className="relative min-w-0">
                <p className={mockTitleClassName}>{item.description}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[0.6875rem] leading-4 text-muted-foreground">
                  <motion.span
                    animate={
                      highlighted && playing
                        ? { opacity: [0.7, 1, 0.7], scale: [1, 1.2, 1] }
                        : { opacity: 1, scale: 1 }
                    }
                    aria-hidden="true"
                    className="inline-flex"
                    initial={false}
                    transition={
                      highlighted && playing
                        ? { duration: 1.6, ease: "easeInOut", repeat: Infinity }
                        : { duration: 0.2 }
                    }
                  >
                    <Sparkles className="size-3 shrink-0" />
                  </motion.span>
                  <span className="truncate">{item.source}</span>
                </p>
              </div>
              <motion.p
                animate={{ opacity: highlighted ? 1 : 0.72 }}
                className="relative shrink-0 font-mono text-xs leading-4 font-semibold tabular-nums text-foreground"
                initial={false}
                transition={{ duration: 0.35 }}
              >
                {item.total}
              </motion.p>
            </div>
          );
        })}
      </div>
      <div className="flex shrink-0 items-baseline justify-between gap-3 border-t border-border/60 px-4 py-3">
        <p className="text-xs leading-4 font-medium text-muted-foreground">
          Total
        </p>
        <p className="font-mono text-sm leading-5 font-semibold tabular-nums tracking-tight text-foreground">
          $8,220
        </p>
      </div>
    </SceneFrame>
  );
}

function FollowUpsBackdrop({ playing }: { playing: boolean }) {
  const activeDay = useCycle(playing, 5, 900);

  return (
    <div className="flex h-full flex-col gap-2.5">
      <BackHeader icon={BellRing} meta="Auto" title="Reminder schedule" />
      <div className="grid grid-cols-5 gap-1.5 pt-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri"].map((day, index) => {
          const active = index === activeDay;

          return (
            <motion.div
              animate={{ opacity: active ? 1 : 0.6 }}
              className={cn(
                "rounded-lg border px-1 py-1.5 text-center",
                active
                  ? "border-primary/40 bg-primary/10 text-primary-ink"
                  : "border-border/50 bg-card/50 text-muted-foreground",
              )}
              initial={false}
              key={day}
              transition={{ duration: 0.25 }}
            >
              <p className="text-[10px] leading-4 font-medium">{day}</p>
              <span
                aria-hidden="true"
                className={cn(
                  "mx-auto mt-1 block size-1 rounded-full",
                  active ? "bg-primary" : "bg-foreground/20",
                )}
              />
            </motion.div>
          );
        })}
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-1">
        {["Kitchen quote", "Bookshelves", "Deck staining"].map((item, index) => (
          <div
            className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border/50 bg-card/50 px-2.5 py-2"
            key={item}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-2 shrink-0 rounded-full",
                index === 0 ? "bg-primary" : "bg-foreground/20",
              )}
            />
            <span className="truncate text-[11px] leading-4 text-muted-foreground">
              {item}
            </span>
            <SkeletonBar
              className="ml-auto w-10"
              delay={index * 0.15}
              playing={playing}
            />
          </div>
        ))}
        <div className="flex flex-col gap-2 pt-1">
          <SkeletonBar className="w-11/12" delay={0.45} playing={playing} />
          <SkeletonBar className="w-3/4" delay={0.6} playing={playing} />
        </div>
      </div>
    </div>
  );
}

function FollowUpsPreview({ playing }: { playing: boolean }) {
  const phase = useCycle(playing, 4, 1100);
  const done = phase >= 2;
  const pressed = phase === 1;

  return (
    <SceneFrame back={<FollowUpsBackdrop playing={playing} />}>
      <MockCardHeader
        action={
          <motion.span
            animate={{ opacity: done ? 1 : 0.75 }}
            className="text-[11px] leading-4 text-muted-foreground"
            initial={false}
            transition={{ duration: 0.25 }}
          >
            {done ? "1 of 2 done" : "2 follow-ups"}
          </motion.span>
        }
        title="Follow-ups"
      />
      <div className="flex flex-col divide-y divide-border/60">
        {followUps.map((item) => {
          const itemDone = item.primary && done;
          const badgeLabel = item.primary
            ? done
              ? "Done"
              : "Due today"
            : done
              ? "Due today"
              : "Upcoming";
          const badgeTone: MockBadgeTone = item.primary
            ? done
              ? "success"
              : "warning"
            : done
              ? "warning"
              : "neutral";

          return (
            <div
              className={cn(
                "relative flex min-h-[5.25rem] min-w-0 items-start gap-3 px-4 py-2.5",
                item.primary && "bg-foreground/[0.04]",
              )}
              key={item.title}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                  itemDone
                    ? "border-success bg-success"
                    : "border-border/80 bg-transparent",
                )}
              >
                <motion.span
                  animate={{
                    opacity: itemDone ? 1 : 0,
                    scale: itemDone ? 1 : 0.4,
                  }}
                  className="inline-flex text-background"
                  initial={false}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <Check aria-hidden="true" className="size-3" strokeWidth={3} />
                </motion.span>
              </span>
              <div className="min-w-0 flex-1">
                <p className={mockTitleClassName}>{item.title}</p>
                <p className={cn(mockSecondaryClassName, "mt-0.5")}>
                  {item.customer}
                </p>
                <p className={cn(mockMonoClassName, "mt-1")}>
                  <span>{item.quoteId}</span>
                  <span className="font-sans"> · </span>
                  <span>{item.amount}</span>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  initial={playing ? { opacity: 0, y: 2 } : false}
                  key={badgeLabel}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <MockBadge label={badgeLabel} tone={badgeTone} />
                </motion.div>
                <motion.div
                  animate={{ scale: item.primary && pressed ? 0.96 : 1 }}
                  initial={false}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  <MockButton
                    icon={itemDone ? Check : undefined}
                    variant={item.primary && !done ? "default" : "ghost"}
                  >
                    {itemDone ? "Done" : "Mark done"}
                  </MockButton>
                </motion.div>
              </div>
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
}

function AcceptedBackdrop({ playing }: { playing: boolean }) {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <BackHeader icon={FileText} meta="Today" title="Quote activity" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        {quoteActivity.map((stage, index) => (
          <div className="flex items-center gap-2" key={stage}>
            <motion.span
              animate={
                index === 2 && playing
                  ? { opacity: [0.55, 1, 0.55], scale: [0.85, 1.15, 0.85] }
                  : { opacity: 1, scale: 1 }
              }
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                index === 2 ? "bg-success" : "bg-foreground/25",
              )}
              initial={false}
              transition={
                index === 2 && playing
                  ? { duration: 2, ease: "easeInOut", repeat: Infinity }
                  : { duration: 0 }
              }
            />
            <span className="text-[11px] leading-4 text-muted-foreground">
              {stage}
            </span>
            <SkeletonBar
              className="ml-auto w-12"
              delay={index * 0.15}
              playing={playing}
            />
          </div>
        ))}
        <div className="flex flex-col gap-2 rounded-lg border border-border/50 bg-card/50 p-2.5">
          <SkeletonBar className="w-11/12" delay={0.45} playing={playing} />
          <SkeletonBar className="w-3/4" delay={0.6} playing={playing} />
          <SkeletonBar className="w-1/2" delay={0.75} playing={playing} />
        </div>
      </div>
    </div>
  );
}

function AcceptedPreview({ playing }: { playing: boolean }) {
  return (
    <SceneFrame back={<AcceptedBackdrop playing={playing} />}>
      <MockCardHeader
        action={
          <motion.div
            animate={playing ? { scale: [1, 1.05, 1] } : { scale: 1 }}
            initial={false}
            transition={
              playing
                ? { duration: 2.4, ease: "easeInOut", repeat: Infinity }
                : { duration: 0 }
            }
          >
            <MockBadge label="Accepted" tone="success" />
          </motion.div>
        }
        title="Quote Q-1048"
      />
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3 rounded-lg bg-accent/60 px-3 py-3">
          <motion.span
            animate={playing ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card text-primary"
            initial={false}
            transition={
              playing
                ? { duration: 2.8, ease: "easeInOut", repeat: Infinity }
                : { duration: 0 }
            }
          >
            <CheckCircle2 aria-hidden="true" className="size-4" />
          </motion.span>
          <div className="min-w-0">
            <p className="truncate text-sm leading-5 font-semibold tracking-tight text-foreground">
              Sarah accepted your quote
            </p>
            <p className="mt-0.5 truncate text-xs leading-4 text-muted-foreground">
              Kitchen remodel · Today
            </p>
          </div>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-border/60 pt-3">
          <p className="text-[0.6875rem] leading-4 font-medium tracking-[0.12em] text-muted-foreground uppercase">
            Quote total
          </p>
          <p className="font-mono text-base leading-5 font-semibold tabular-nums tracking-tight text-foreground">
            $8,220
          </p>
        </div>
        <div className="flex justify-end">
          <motion.div
            animate={playing ? { scale: [1, 1.03, 1] } : { scale: 1 }}
            initial={false}
            transition={
              playing
                ? {
                    delay: 0.4,
                    duration: 3.2,
                    ease: "easeInOut",
                    repeat: Infinity,
                  }
                : { duration: 0 }
            }
          >
            <MockButton icon={ArrowRight}>View quote</MockButton>
          </motion.div>
        </div>
      </div>
    </SceneFrame>
  );
}

export function WorkflowStepPreview({
  preview,
  playing,
}: {
  preview: WorkflowPreviewId;
  playing: boolean;
}) {
  if (preview === "inquiries") {
    return <InquiriesPreview playing={playing} />;
  }
  if (preview === "quotes") {
    return <QuotePreview playing={playing} />;
  }
  if (preview === "followUps") {
    return <FollowUpsPreview playing={playing} />;
  }
  return <AcceptedPreview playing={playing} />;
}
