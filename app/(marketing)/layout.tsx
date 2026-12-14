export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="font-scope-geist relative isolate min-h-screen bg-background">
      {children}
    </div>
  );
}
