"use client";

import { useState } from "react";
import { AlertCircle, Check, Wallet } from "lucide-react";
import { useWallet } from "./WalletProvider";

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export default function WalletButton() {
  const { address, error, connect } = useWallet();
  const [connecting, setConnecting] = useState(false);

  async function handleConnect() {
    setConnecting(true);
    try {
      await connect();
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="wallet-control">
      <button
        className={`wallet-button${address ? " wallet-connected" : ""}`}
        disabled={connecting}
        onClick={handleConnect}
        type="button"
      >
        {address ? <Check size={16} /> : <Wallet size={16} />}
        <span>{connecting ? "Connecting…" : address ? shortAddress(address) : "Connect wallet"}</span>
      </button>
      {error && (
        <span className="wallet-error" role="alert">
          <AlertCircle size={14} /> {error}
        </span>
      )}
    </div>
  );
}
