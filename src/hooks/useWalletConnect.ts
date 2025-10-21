import { useCallback, useEffect, useRef } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

interface UseWalletConnectReturn {
  isConnected: boolean;
  isConnecting: boolean;
  walletAddress: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

/**
 * Hook for connecting/disconnecting Solana wallet.
 * Wraps the wallet adapter logic with a simpler interface.
 */
export const useWalletConnect = (): UseWalletConnectReturn => {
  const {
    publicKey,
    connect: walletConnect,
    disconnect: walletDisconnect,
    connected,
    connecting,
    wallet,
  } = useWallet();
  const { setVisible: setWalletModalVisible } = useWalletModal();
  const pendingConnectionRef = useRef(false);

  const walletAddress = publicKey?.toBase58() || null;

  // Watch for wallet selection from modal and auto-connect
  useEffect(() => {
    const attemptConnection = async () => {
      if (wallet && !connected && !connecting && pendingConnectionRef.current) {
        try {
          console.log("Wallet selected from modal, connecting:", wallet.adapter.name);
          await walletConnect();
          pendingConnectionRef.current = false;
        } catch (error) {
          console.error("Failed to connect after wallet selection:", error);
          pendingConnectionRef.current = false;
        }
      }
    };

    attemptConnection();
  }, [wallet, connected, connecting, walletConnect]);

  const connect = useCallback(async () => {
    try {
      if (connected) {
        console.log("Already connected");
        return;
      }

      // If no wallet is selected, open the modal and mark as pending
      if (!wallet) {
        console.log("No wallet selected, opening modal");
        pendingConnectionRef.current = true;
        setWalletModalVisible(true);
        return;
      }

      // If wallet is selected but not connected, connect it
      console.log("Connecting to wallet:", wallet.adapter.name);
      await walletConnect();
    } catch (error) {
      console.error("Error connecting wallet:", error);
      pendingConnectionRef.current = false;
      throw error;
    }
  }, [connected, wallet, walletConnect, setWalletModalVisible]);

  const disconnect = useCallback(async () => {
    try {
      if (!connected) {
        return;
      }
      pendingConnectionRef.current = false;
      await walletDisconnect();
    } catch (error) {
      console.error("Error disconnecting wallet:", error);
      throw error;
    }
  }, [connected, walletDisconnect]);

  return {
    isConnected: connected,
    isConnecting: connecting,
    walletAddress,
    connect,
    disconnect,
  };
};
