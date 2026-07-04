const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";
const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

const state = {
  publicKey: "",
};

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
  const freighter = getFreighter();

  if (!freighter) {
    throw new Error(
      "Freighter is not available in this browser. Install/enable the Freighter extension, allow it on localhost, then refresh this page."
    );
  }

  const connection = await freighter.isConnected();
  if (connection?.isConnected === false || connection === false) {
    throw new Error("Freighter is installed but not connected.");
  }

  if (freighter.requestAccess) {
    const access = await freighter.requestAccess();
    return access.address || access.publicKey || access;
  }

  const addressResult = await freighter.getAddress();
  return addressResult.address || addressResult.publicKey || addressResult;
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

async function signWithFreighter(xdr) {
  const freighter = getFreighter();
  const result = await freighter.signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: state.publicKey,
  });

  return result.signedTxXdr || result;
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

    const sourceAccount = await server().loadAccount(state.publicKey);
    const builder = new StellarSdk.TransactionBuilder(sourceAccount, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(
        StellarSdk.Operation.payment({
          destination,
          asset: StellarSdk.Asset.native(),
          amount,
        })
      )
      .setTimeout(60);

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
    const message = error.response?.data?.extras?.result_codes
      ? JSON.stringify(error.response.data.extras.result_codes)
      : error.message;
    setStatus("error", "Transaction Failed", message);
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
