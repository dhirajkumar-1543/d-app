# Stellar White Belt Payment dApp

A Level 1 Stellar testnet dApp for connecting Freighter, viewing an XLM balance,
funding a testnet wallet, and sending XLM payments.

![Full-page screenshot](./screenshots/full-page.png)

## Features

- Connect and disconnect Freighter wallet
- Uses Stellar testnet only
- Fetches and displays native XLM balance
- Funds new testnet accounts with Friendbot
- Sends XLM to any Stellar public key
- Shows success and failure feedback
- Links successful transactions to Stellar Expert testnet explorer

## Requirements Checklist

- [x] Wallet setup: Freighter wallet and Stellar testnet
- [x] Wallet connection: connect and disconnect buttons
- [x] Balance handling: fetch and display connected wallet XLM balance
- [x] Transaction flow: send testnet XLM to any valid public key
- [x] Feedback: success or failure message with transaction hash on success
- [x] Error handling: missing wallet, unfunded account, invalid address, failed send

## Screenshots

Current full-page UI screenshot:

![Full-page screenshot](./screenshots/full-page.png)

Required submission screenshots to capture after connecting Freighter:

- Wallet connected state
- XLM balance displayed
- Successful testnet transaction with hash or confirmation message

These states depend on the Freighter browser extension, so capture them from
`http://localhost:5173` after connecting a testnet wallet and sending a small
testnet payment.

## Run Locally

Serve the folder, then open the local URL in a browser with Freighter installed.

```bash
npm run dev
```

Then visit:

```text
http://localhost:5173
```

If the port is busy, stop old Node servers and run again:

```powershell
Get-Process node | Stop-Process -Force; npm run dev
```

The `npm run dev` command also tries to stop an old copy of this project's
server before starting a new one.

## Project Structure

```text
client/
  index.html
  styles.css
  app.js
server/
  server.js
package.json
README.md
```

The `client` folder contains the browser dApp. The `server` folder contains a
small Node static server that serves the client files locally.

## Wallet Setup

1. Install Freighter from <https://freighter.app/>.
2. Create or import a wallet.
3. Switch Freighter to Testnet.
4. Connect the wallet in the dApp.
5. Use **Fund Testnet Wallet** if the account has no testnet XLM.

## Deploy

This is a static app, so it can be deployed to GitHub Pages, Netlify, Vercel,
Cloudflare Pages, or any static hosting provider.

For GitHub Pages:

1. Push this repository to GitHub.
2. Open repository **Settings > Pages**.
3. Deploy from the `client` folder, or configure the static host publish
   directory as `client`.
4. Use the generated public URL for submission.
