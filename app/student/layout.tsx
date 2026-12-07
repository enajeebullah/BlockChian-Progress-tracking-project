import { WalletProvider } from "@/app/components/WalletProvider";

export default function StudentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <WalletProvider>{children}</WalletProvider>;
}
