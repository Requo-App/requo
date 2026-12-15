/** Landing inquiries preview mock: inbox list with status filters. */
import {
  CircleDot,
  Clock3,
  FileText,
  Globe,
  Phone,
  Plus,
  Search,
  Users,
} from "lucide-react";

import {
  MockAvatar,
  MockBadge,
  MockButton,
  MockList,
  MockRow,
  MockSourceLabel,
  mockMonoClassName,
  mockSecondaryClassName,
  mockTitleClassName,
  type MockBadgeTone,
} from "@/components/marketing/marketing-mock-primitives";
import { cn } from "@/lib/utils";

import { MarketingMockFrame } from "./marketing-mock-frame";

const inquiries = [
  {
    name: "Sarah Jenkins",
    initials: "SJ",
    service: "Kitchen remodel",
    time: "2m ago",
    status: {
      tone: "info" as MockBadgeTone,
      label: "New",
      icon: CircleDot,
    },
    source: { label: "Web form", icon: Globe },
    selected: true,
  },
  {
    name: "Leo Park",
    initials: "LP",
    service: "Custom bookshelves",
    time: "1h ago",
    status: {
      tone: "highlight" as MockBadgeTone,
      label: "Quoted",
      icon: FileText,
    },
    source: { label: "Phone", icon: Phone },
    selected: false,
  },
  {
    name: "Maya Fields",
    initials: "MF",
    service: "Hardwood refinishing",
    time: "Yesterday",
    status: {
      tone: "warning" as MockBadgeTone,
      label: "Waiting",
      icon: Clock3,
    },
    source: { label: "Referral", icon: Users },
    selected: false,
  },
] as const;

const inquiryFilters = ["All", "New", "Quoted", "Waiting"] as const;

export function InquiriesPreviewMock({ compact }: { compact: boolean }) {
  return (
    <MarketingMockFrame
      action={
        <MockButton icon={Plus}>Quick-add inquiry</MockButton>
      }
      compact={compact}
      flush
      title="Inquiries"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4 py-2">
        <div className="flex min-w-0 items-center gap-3 overflow-hidden text-[0.6875rem] leading-4 font-medium">
          {inquiryFilters.map((filter, index) => (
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

      <MockList className="flex-1">
        {inquiries.map((inquiry) => (
          <MockRow
            className="min-h-0 flex-1 py-2"
            highlighted={inquiry.selected}
            key={inquiry.name}
          >
            <MockAvatar initials={inquiry.initials} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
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
                <MockSourceLabel icon={inquiry.source.icon}>
                  {inquiry.source.label}
                </MockSourceLabel>
                <span className={cn(mockMonoClassName, "shrink-0")}>
                  {inquiry.time}
                </span>
              </div>
            </div>
          </MockRow>
        ))}
      </MockList>
    </MarketingMockFrame>
  );
}

