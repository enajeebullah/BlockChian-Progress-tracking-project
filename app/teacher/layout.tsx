import { WalletProvider } from "@/app/components/WalletProvider";

export default function TeacherLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <WalletProvider>{children}</WalletProvider>;
}
