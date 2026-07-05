const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";
const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
const FREIGHTER_WAIT_MS = 2500;
const FREIGHTER_API_URL = "https://esm.sh/@stellar/freighter-api";

const state = {
  publicKey: "",
};

let freighterApiPromise;

const els = {
  walletEmpty: document.querySelector("#wallet-empty"),
  walletReady: document.querySelector("#wallet-ready"),
  connectBtn: document.querySelector("#connect-btn"),
  disconnectBtn: document.querySelector("#disconnect-btn"),
  refreshBtn: document.querySelector("#refresh-btn"),
  fundBtn: document.querySelector("#fund-btn"),
  sendBtn: document.querySelector("#send-btn"),
  publicKey: document.querySelector("#public-key"),
  balance: document.querySelector("#balance"),
  form: document.querySelector("#payment-form"),
  destination: document.querySelector("#destination"),
  amount: document.querySelector("#amount"),
  memo: document.querySelector("#memo"),
  statusCard: document.querySelector("#status-card"),
  statusLabel: document.querySelector("#status-label"),
  statusMessage: document.querySelector("#status-message"),
};

const server = () => new StellarSdk.Horizon.Server(HORIZON_URL);

function getFreighter() {
  return window.freighterApi || window.freighter;
}

async function getFreighterApiModule() {
  if (!freighterApiPromise) {
    freighterApiPromise = import(FREIGHTER_API_URL).catch(() => null);
  }

  return freighterApiPromise;
}

function normalizeFreighterApi(api) {
  if (!api) {
    return null;
  }

  if (api.default && typeof api.default === "object") {
    return api.default;
  }

  return api;
}

function delay(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function waitForFreighter(timeoutMs = FREIGHTER_WAIT_MS) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const freighter = normalizeFreighterApi(getFreighter());
    if (freighter) {
      return freighter;
    }

    await delay(100);
  }

  return normalizeFreighterApi(getFreighter()) || normalizeFreighterApi(await getFreighterApiModule());
}

function readFreighterValue(result, keys) {
  if (!result || typeof result !== "object") {
    return result;
  }

  if (result.error) {
    throw new Error(result.error);
  }

  return keys.map((key) => result[key]).find(Boolean);
}

async function readFreighterPublicKey(freighter) {
  const addressKeys = ["address", "publicKey", "accountId"];

  if (freighter.requestAccess) {
    return readFreighterValue(await freighter.requestAccess(), addressKeys);
  }

  if (freighter.getAddress) {
    return readFreighterValue(await freighter.getAddress(), addressKeys);
  }

  if (freighter.getPublicKey) {
    return readFreighterValue(await freighter.getPublicKey(), addressKeys);
  }

  if (freighter.getUserInfo) {
    return readFreighterValue(await freighter.getUserInfo(), addressKeys);
  }

  const methods = Object.keys(freighter)
    .concat(Object.getOwnPropertyNames(freighter))
    .filter((key) => typeof freighter[key] === "function")
    .filter((key, index, list) => list.indexOf(key) === index)
    .sort();

  throw new Error(
    `Freighter loaded, but no supported address method was found. Detected methods: ${
      methods.join(", ") || "none"
    }.`
  );
}

function getMissingFreighterMessage() {
  const currentSite = window.location.origin;

  if (window.location.protocol === "file:") {
    return "Freighter is not available on file URLs. Start the dev server and open http://localhost:5173 instead.";
  }

  return [
    "Freighter is not available to this browser page.",
    `Current site: ${currentSite}.`,
    "Open this app in the same Chrome/Brave profile where Freighter is installed, then enable Freighter for this site and refresh.",
  ].join(" ");
}

function setStatus(type, label, message) {
  els.statusCard.className = `status-card ${type || ""}`.trim();
  els.statusLabel.textContent = label;
  els.statusMessage.innerHTML = message;
}

function setBusy(isBusy) {
  els.connectBtn.disabled = isBusy;
  els.refreshBtn.disabled = isBusy || !state.publicKey;
  els.fundBtn.disabled = isBusy || !state.publicKey;
  els.sendBtn.disabled = isBusy || !state.publicKey;
}

function renderWallet() {
  const connected = Boolean(state.publicKey);
  els.walletEmpty.classList.toggle("hidden", connected);
  els.walletReady.classList.toggle("hidden", !connected);
  els.sendBtn.disabled = !connected;
  els.publicKey.textContent = state.publicKey || "-";
}

async function requestPublicKey() {
  const freighter = await waitForFreighter();
  let publicKey;

  if (!freighter) {
    throw new Error(getMissingFreighterMessage());
  }

  if (freighter.isConnected) {
    const connection = await freighter.isConnected();
    const isConnected = readFreighterValue(connection, ["isConnected"]);
    if (isConnected === false || connection === false) {
      throw new Error("Freighter is not connected or is not enabled for this site.");
    }
  }

  publicKey = await readFreighterPublicKey(freighter);

  if (!publicKey) {
    throw new Error("Freighter did not return a wallet address.");
  }

  return publicKey;
}

async function fetchBalance() {
  if (!state.publicKey) return;

  setBusy(true);
  setStatus("pending", "Loading", "Fetching your testnet XLM balance.");

  try {
    const account = await server().loadAccount(state.publicKey);
    const nativeBalance = account.balances.find((balance) => balance.asset_type === "native");
    els.balance.textContent = Number(nativeBalance?.balance || 0).toFixed(7);
    setStatus("success", "Balance Updated", "Your XLM balance is current.");
  } catch (error) {
    els.balance.textContent = "0.0000000";
    setStatus(
      "error",
      "Balance Unavailable",
      `${error.message}. Use the fund button if this testnet account is new.`
    );
  } finally {
    setBusy(false);
  }
}

async function connectWallet() {
  setBusy(true);
  setStatus("pending", "Connecting", "Requesting Freighter wallet access.");

  try {
    state.publicKey = await requestPublicKey();
    renderWallet();
    await fetchBalance();
  } catch (error) {
    setStatus("error", "Connection Failed", error.message);
  } finally {
    setBusy(false);
  }
}

function disconnectWallet() {
  state.publicKey = "";
  els.balance.textContent = "0.0000000";
  renderWallet();
  setStatus("pending", "Disconnected", "Wallet disconnected from this page.");
}

async function fundWallet() {
  if (!state.publicKey) return;

  setBusy(true);
  setStatus("pending", "Funding", "Requesting testnet XLM from Friendbot.");

  try {
    const response = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(state.publicKey)}`);
    if (!response.ok) {
      throw new Error("Friendbot could not fund this account");
    }
    await fetchBalance();
    setStatus("success", "Funded", "Friendbot funded your testnet account.");
  } catch (error) {
    setStatus("error", "Funding Failed", error.message);
  } finally {
    setBusy(false);
  }
}

function validatePayment(destination, amount) {
  if (!StellarSdk.StrKey.isValidEd25519PublicKey(destination)) {
    throw new Error("Enter a valid Stellar public key that starts with G.");
  }

  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error("Enter an XLM amount greater than zero.");
  }
}

async function accountExists(publicKey) {
  try {
    await server().loadAccount(publicKey);
    return true;
  } catch (error) {
    if (error.response?.status === 404) {
      return false;
    }

    throw error;
  }
}

async function signWithFreighter(xdr) {
  const freighter = await waitForFreighter();
  if (!freighter) {
    throw new Error(getMissingFreighterMessage());
  }

  const result = await freighter.signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: state.publicKey,
  });

  if (result.error) {
    throw new Error(result.error);
  }

  const signedXdr = result.signedTxXdr || result.signedXDR || result;
  if (typeof signedXdr !== "string") {
    throw new Error("Freighter did not return a signed transaction.");
  }

  return signedXdr;
}

function getTransactionError(error) {
  const resultCodes = error.response?.data?.extras?.result_codes;
  if (resultCodes) {
    const operationCode = resultCodes.operations?.[0];
    if (operationCode === "op_underfunded") {
      return "Not enough testnet XLM. Fund your wallet or send a smaller amount.";
    }
    if (operationCode === "op_no_destination") {
      return "Destination account does not exist. Send at least 1 XLM so the app can create it.";
    }
    if (operationCode === "op_low_reserve") {
      return "Amount is too low to create a new Stellar account. Send at least 1 XLM.";
    }

    return JSON.stringify(resultCodes);
  }

  return error.message || "Unknown transaction error.";
}

async function sendPayment(event) {
  event.preventDefault();
  if (!state.publicKey) return;

  const destination = els.destination.value.trim();
  const amount = Number(els.amount.value).toFixed(7);
  const memoText = els.memo.value.trim();

  setBusy(true);
  setStatus("pending", "Preparing", "Building the Stellar testnet transaction.");

  try {
    validatePayment(destination, amount);

    const destinationExists = await accountExists(destination);
    if (!destinationExists && Number(amount) < 1) {
      throw new Error("New Stellar accounts need at least 1 XLM. Send 1 XLM or more.");
    }

    const sourceAccount = await server().loadAccount(state.publicKey);
    const builder = new StellarSdk.TransactionBuilder(sourceAccount, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    });

    if (destinationExists) {
      builder.addOperation(
        StellarSdk.Operation.payment({
          destination,
          asset: StellarSdk.Asset.native(),
          amount,
        })
      );
    } else {
      builder.addOperation(
        StellarSdk.Operation.createAccount({
          destination,
          startingBalance: amount,
        })
      );
    }

    builder.setTimeout(60);

    if (memoText) {
      builder.addMemo(StellarSdk.Memo.text(memoText));
    }

    const transaction = builder.build();
    const signedXdr = await signWithFreighter(transaction.toXDR());
    const signedTransaction = StellarSdk.TransactionBuilder.fromXDR(
      signedXdr,
      NETWORK_PASSPHRASE
    );
    const result = await server().submitTransaction(signedTransaction);
    const hash = result.hash;
    const explorerUrl = `https://stellar.expert/explorer/testnet/tx/${hash}`;

    els.form.reset();
    await fetchBalance();
    setStatus(
      "success",
      "Transaction Sent",
      `Payment confirmed. Hash: <a href="${explorerUrl}" target="_blank" rel="noreferrer">${hash}</a>`
    );
  } catch (error) {
    setStatus("error", "Transaction Failed", getTransactionError(error));
  } finally {
    setBusy(false);
  }
}

els.connectBtn.addEventListener("click", connectWallet);
els.disconnectBtn.addEventListener("click", disconnectWallet);
els.refreshBtn.addEventListener("click", fetchBalance);
els.fundBtn.addEventListener("click", fundWallet);
els.form.addEventListener("submit", sendPayment);

renderWallet();
