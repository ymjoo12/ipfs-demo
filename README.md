# IPFS Certificate Demo

A minimal certificate issuance system using **IPFS** + **Solidity smart contract**.

No database needed — the smart contract acts as the on-chain registry, and certificate data is stored on IPFS.

## How It Works

```
Certificate JSON → IPFS Upload (get CID) → Smart Contract (register CID on-chain)
Verification: query contract by CID or ID → confirm issuer, recipient, validity
```

## Architecture

```
contracts/
  CertificateRegistry.sol   # On-chain certificate registry (issue / verify / revoke)
scripts/
  deploy.js                 # Deploy contract
  demo.js                   # Full demo: issue → verify → revoke → re-verify
  issue.js                  # Issue a certificate (supports Pinata IPFS)
  verify.js                 # Verify a certificate by ID or CID
test/
  CertificateRegistry.test.js  # 7 tests
```

## Quick Start

```bash
# Install dependencies
npm install

# Compile the smart contract
npm run compile

# Run tests
npm run test

# Run the full demo (local Hardhat network, no setup needed)
npx hardhat run scripts/demo.js
```

## Run with Local Node

```bash
# Terminal 1: Start a persistent local node
npx hardhat node

# Terminal 2: Deploy and run demo against the local node
npx hardhat run scripts/deploy.js --network localhost
npx hardhat run scripts/demo.js --network localhost
```

## Use Real IPFS (Pinata)

Set the `PINATA_JWT` environment variable to upload certificates to IPFS via [Pinata](https://pinata.cloud):

```bash
PINATA_JWT=your_jwt_here npx hardhat run scripts/issue.js --network localhost
```

Without `PINATA_JWT`, certificates are saved locally in `certificates/` with a simulated CID.

## Smart Contract API

| Function | Description |
|---|---|
| `issue(recipient, ipfsCid)` | Issue a certificate (issuer only) |
| `verify(id)` | Verify by certificate ID |
| `verifyByCid(cid)` | Verify by IPFS CID |
| `revoke(id)` | Revoke a certificate (original issuer only) |
| `addIssuer(address)` | Authorize a new issuer (owner only) |
| `removeIssuer(address)` | Remove an issuer (owner only) |

## Why No Database?

- **Certificate data** → stored on IPFS (addressed by CID)
- **Registry** → smart contract `mapping` stores issuer, recipient, CID, timestamp, revocation status
- **Verification** → query the contract by CID or ID

The contract itself is the immutable, trustless database.
