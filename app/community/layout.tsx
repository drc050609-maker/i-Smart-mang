import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community Portal — iSmart Music School",
  description:
    "Share pictures from past iSmart Music School events with the school community.",
};

export default function CommunityLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-full flex-1 bg-gray-50 dark:bg-gray-900">
      {children}
    </div>
  );
}
