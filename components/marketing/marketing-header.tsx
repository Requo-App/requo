"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BookDemoDialog } from "@/components/marketing/book-demo-dialog";
import { MarketingHeaderShell } from "@/components/marketing/marketing-header-shell";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import { homePath } from "@/features/businesses/routes";
import { authClient } from "@/lib/auth/client";

const demoButtonClass =
  "marketing-pw-outline-button marketing-pw-nav-demo h-7 border border-transparent bg-background px-3 text-xs transition-none hover:bg-muted/50";
const trialButtonClass =
  "h-7 gap-2 border-[0.5px] border-primary-foreground/25 bg-primary px-3 text-xs text-primary-foreground ring-1 ring-primary/40 hover:bg-primary/90";

/**
 * Marketing site header. Uses client-side session detection so marketing
 * pages can be statically generated at build time without calling headers()
 * or cookies().
 */
export function MarketingHeader() {
  return (
    <MarketingHeaderShell
      actions={<DesktopActions />}
      mobileActions={<MobileActions />}
    />
  );
}

function DesktopActions() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <DesktopActionsFallback />;
  }

  if (session?.user) {
    return (
      <Button asChild className={trialButtonClass} size="sm">
        <Link href={homePath}>
          Dashboard
          <ArrowRight data-icon="inline-end" />
        </Link>
      </Button>
    );
  }

  return (
    <>
      <BookDemoDialog className={demoButtonClass} size="sm" variant="outline">
        Book a Demo
      </BookDemoDialog>
      <Button asChild className={trialButtonClass} size="sm">
        <Link href="/signup">Start Free Trial</Link>
      </Button>
    </>
  );
}

function DesktopActionsFallback() {
  return (
    <>
      <Button className={demoButtonClass} size="sm" variant="outline" disabled>
        Book a Demo
      </Button>
      <Button className={trialButtonClass} size="sm" disabled>
        Start Free Trial
      </Button>
    </>
  );
}

function MobileActions() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <MobileActionsFallback />;
  }

  if (session?.user) {
    return (
      <SheetClose asChild>
        <Button asChild className="h-11 w-full" size="lg">
          <Link href={homePath}>
            Go to dashboard
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </SheetClose>
    );
  }

  return (
    <>
      <SheetClose asChild>
        <div>
          <BookDemoDialog
            className="h-11 w-full text-sm font-medium"
            size="lg"
            variant="outline"
          >
            Book a Demo
          </BookDemoDialog>
        </div>
      </SheetClose>
      <SheetClose asChild>
        <Button asChild className="h-11 w-full" size="lg">
          <Link href="/signup">Start Free Trial</Link>
        </Button>
      </SheetClose>
      <SheetClose asChild>
        <Link
          className="text-center text-xs font-medium text-muted-foreground hover:text-foreground"
          href="/login"
        >
          Already have an account? Log in
        </Link>
      </SheetClose>
    </>
  );
}

function MobileActionsFallback() {
  return (
    <>
      <Button
        className="h-11 w-full text-sm font-medium"
        size="lg"
        variant="outline"
        disabled
      >
        Book a Demo
      </Button>
      <Button className="h-11 w-full" size="lg" disabled>
        Start Free Trial
      </Button>
    </>
  );
}
