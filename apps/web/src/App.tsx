import { useEffect, useMemo, useState } from "react";

import { createClient, type QoreChainClient } from "@qorechain/sdk";
import { mldsa } from "@qorechain/pqc";
import {
  connectQorex,
  getQorexNative,
  isQorexRejection,
  qorexSignAndBroadcast,
} from "@qorechain/wallet-adapter";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";

// Public testnet endpoints (CORS is open on testnet).
const REST_URL = import.meta.env.VITE_QORE_REST_URL ?? "https://api-testnet.qore.host";
const EVM_RPC_URL = import.meta.env.VITE_QORE_EVM_RPC_URL ?? "https://evm-testnet.qore.host";
const CHAIN_ID = "qorechain-diana" as const;
const hex = (u: Uint8Array): string => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");

interface Balance { denom: string; amount: string }

export function App(): JSX.Element {
  const client: QoreChainClient = useMemo(
    () => createClient({ network: "testnet", endpoints: { rest: REST_URL, evmRpc: EVM_RPC_URL } }),
    [],
  );
  const [address, setAddress] = useState("");
  const [lookup, setLookup] = useState("");
  const [balances, setBalances] = useState<Balance[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [pqc, setPqc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function readAddress(): Promise<string> {
    const w = window as unknown as { qorex?: { native?: { getKey(c: string): Promise<{ bech32Address?: string }> } } };
    const key = await w.qorex?.native?.getKey(CHAIN_ID);
    return typeof key?.bech32Address === "string" ? key.bech32Address : "";
  }

  async function connect(): Promise<void> {
    setError(null);
    if (!getQorexNative()) {
      setError("QoreX not found. Install QoreX (extension or app browser), switch it to Testnet, and reload.");
      return;
    }
    try {
      await connectQorex({ chainId: CHAIN_ID });
      const addr = await readAddress();
      setAddress(addr);
      setLookup(addr);
      setStatus(addr ? `Connected to QoreX: ${addr}` : "Connected to QoreX.");
    } catch (err) {
      setError(isQorexRejection(err) ? "Request rejected in QoreX." : String(err instanceof Error ? err.message : err));
    }
  }

  // Follow account / network changes inside QoreX.
  useEffect(() => {
    const onChange = (): void => {
      void readAddress().then((addr) => {
        setAddress(addr);
        setLookup(addr);
        setStatus(addr ? `Connected to QoreX: ${addr}` : null);
      });
    };
    window.addEventListener("qorex_keystorechange", onChange);
    return () => window.removeEventListener("qorex_keystorechange", onChange);
  }, []);

  async function sendProof(): Promise<void> {
    setError(null);
    setTxHash(null);
    if (!address) { setError("Connect QoreX first."); return; }
    setLoading(true);
    try {
      const msg = MsgSend.fromPartial({
        fromAddress: address,
        toAddress: address,
        amount: [{ denom: "uqor", amount: "1" }],
      });
      // QoreX adds the ML-DSA-87 layer next to the secp256k1 signature (hybrid) and broadcasts.
      const res = await qorexSignAndBroadcast({
        chainId: CHAIN_ID,
        messages: [{ typeUrl: "/cosmos.bank.v1beta1.MsgSend", value: MsgSend.encode(msg).finish() }],
        memo: "pqc-sign-check hybrid proof",
      });
      setTxHash(res.txHash);
      // QoreX reports the post-quantum layer state; only call it hybrid when it was actually shielded.
      const shield = (res as { shield?: string }).shield ?? "unknown";
      setStatus(res.code === 0
        ? shield === "shielded"
          ? "Hybrid-signed transaction landed (shielded)."
          : `Transaction landed; shield state: ${shield}.`
        : `Chain code ${res.code}; shield state: ${shield}.`);
    } catch (err) {
      setError(isQorexRejection(err) ? "Request rejected in QoreX." : String(err instanceof Error ? err.message : err));
    } finally {
      setLoading(false);
    }
  }

  async function loadBalance(): Promise<void> {
    setError(null);
    setBalances(null);
    if (!lookup.trim()) { setError("Enter or connect an address first."); return; }
    setLoading(true);
    try {
      const res = await client.rest.getAllBalances(lookup.trim());
      setBalances(res.balances as Balance[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function selfCheck(): void {
    // Sign and verify in the browser, then flip one byte: ML-DSA-87 must reject it.
    const { publicKey, secretKey } = mldsa.keygen();
    const m = new TextEncoder().encode("hello post-quantum world");
    const sig = mldsa.sign(secretKey, m);
    const ok = mldsa.verify(publicKey, m, sig) === true;
    const bad = sig.slice();
    bad[0] = bad[0] === 0 ? 1 : 0;
    const tampered = mldsa.verify(publicKey, m, bad) === true;
    setPqc(`signature ${sig.length} bytes, verify: ${ok}, tampered verify: ${tampered}, pubkey ${hex(publicKey).slice(0, 16)}...`);
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 720, margin: "2rem auto", padding: "0 1rem", lineHeight: 1.5 }}>
      <h1>pqc-sign-check</h1>
      <p style={{ color: "#555" }}>
        Post-quantum signature check on QoreChain testnet (<code>{CHAIN_ID}</code>). Testnet only, no real value.
      </p>

      <section style={{ marginTop: "1.5rem" }}>
        <h2>1. Connect QoreX</h2>
        <button onClick={connect}>Connect QoreX (Testnet)</button>
        {status && <p>{status}</p>}
      </section>

      <section style={{ marginTop: "1.5rem" }}>
        <h2>2. Send a hybrid-signed transaction</h2>
        <p>Sends 0.000001 QOR to your own address. QoreX signs it; on the native lane it adds the ML-DSA-87 layer, which the result confirms as shielded.</p>
        <button onClick={sendProof} disabled={loading || !address}>Send via QoreX</button>
        {txHash && <p>Tx hash: <code>{txHash}</code></p>}
      </section>

      <section style={{ marginTop: "1.5rem" }}>
        <h2>3. Balance</h2>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="qor1..." style={{ flex: 1, padding: "0.5rem" }} aria-label="QoreChain address" />
          <button onClick={loadBalance} disabled={loading}>Get balance</button>
        </div>
        {balances && <ul>{balances.length === 0 && <li>(no balances)</li>}{balances.map((b) => <li key={b.denom}>{b.amount} {b.denom}</li>)}</ul>}
      </section>

      <section style={{ marginTop: "1.5rem" }}>
        <h2>4. Sign and verify in your browser (ML-DSA-87)</h2>
        <button onClick={selfCheck}>Run self-check</button>
        {pqc && <p><code>{pqc}</code></p>}
      </section>

      {error && <p style={{ color: "#b00020", marginTop: "1rem" }} role="alert">{error}</p>}
    </main>
  );
}
