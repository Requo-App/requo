import { Geist } from "next/font/google";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`font-scope-geist ${geistSans.variable} relative isolate min-h-screen bg-background`}
    >
      {children}
    </div>
  );
}
