"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  connectSepoliaWallet,
  getInjectedProvider,
  SEPOLIA_CHAIN_ID,
} from "@/lib/ethereum";

type WalletContextValue = {
  address: string | null;
  error: string | null;
  connect: () => Promise<string | null>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshWallet = useCallback(async () => {
    const provider = getInjectedProvider();
    const [chainId, accounts] = await Promise.all([
      provider.send("eth_chainId", []) as Promise<string>,
      provider.send("eth_accounts", []) as Promise<string[]>,
    ]);

    if (BigInt(chainId) !== SEPOLIA_CHAIN_ID) {
      setAddress(null);
      setError("Switch MetaMask to the Sepolia test network, then try again.");
      return;
    }

    setError(null);
    setAddress(accounts[0] ?? null);
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    try {
      const wallet = await connectSepoliaWallet();
      setAddress(wallet.address);
      return wallet.address;
    } catch (connectError) {
      setError(
        connectError instanceof Error
          ? connectError.message
          : "Wallet connection failed. Please try again.",
      );
      return null;
    }
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;

    const handleWalletChange = () => {
      void refreshWallet().catch((refreshError: unknown) => {
        setAddress(null);
        setError(
          refreshError instanceof Error
            ? refreshError.message
            : "Unable to read the connected wallet.",
        );
      });
    };

    window.ethereum.on?.("accountsChanged", handleWalletChange);
    window.ethereum.on?.("chainChanged", handleWalletChange);
    handleWalletChange();

    return () => {
      window.ethereum?.removeListener?.("accountsChanged", handleWalletChange);
      window.ethereum?.removeListener?.("chainChanged", handleWalletChange);
    };
  }, [refreshWallet]);

  const value = useMemo(
    () => ({ address, error, connect }),
    [address, connect, error],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used inside WalletProvider.");
  }
  return context;
}
