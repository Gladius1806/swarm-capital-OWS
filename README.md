# SwarmCapital - OWS x XMTP Hackathon MVP

SwarmCapital is an autonomous shared capital manager for pooled USDT/USDC.
It shows how AI agents can execute treasury actions safely, **without direct private key exposure**.

## Elevator Pitch

AI should propose transactions, not own private keys.

SwarmCapital combines:

- **OWS policy-gated execution**
- **XMTP-style human approval**
- **CAIP chain-aware guardrails**
- **runtime-configurable max allocation policy**

## Why This Matters

Most AI agent demos still rely on unsafe key-handling patterns.
SwarmCapital demonstrates a safer architecture:

1. AI scans opportunities
2. Human approves in chat flow
3. OWS policy checks run before signing
4. Unsafe actions are denied in real time

## Core Demo Flows

### 1) Happy Path

1. Click `Scan Opportunities`
2. AI proposes a pool action
3. Click `Approve Latest Proposal`
4. OWS accepts and execution completes

### 2) Rogue Agent Test (Security Proof)

1. Click `Rogue Agent Test`
2. Agent attempts unsafe 100% allocation
3. OWS policy rejects the transaction
4. UI displays red block alert + policy reasons

This is the strongest live proof that policy-gated signing works.

## OWS Alignment

Backend simulates OWS-aligned structures and enforcement:

- `SignAndSendRequest` request shape
- `PolicyContext` evaluation flow
- `PolicyResult` style response (`allow`, reasons, evaluated timestamp)
- CAIP chain IDs:
  - `eip155:42161` (Arbitrum)
  - `eip155:8453` (Base)
  - `eip155:56` (BNB)
- Approved pool addresses enforced by chain
- Runtime policy limit control from UI (`5%` to `25%`)

Reference: [OWS Docs](https://docs.openwallet.sh/)

## Features

- Light, clean submission-ready dashboard
- Deterministic demo mode for reliable live judging
- Policy Explain panel (allow/deny + reason)
- Execution timeline visualization
- Proof-of-security badges
- FAQ section for non-technical judges

## Tech Stack

- Frontend: React, Tailwind CSS, Framer Motion, Lucide React
- Backend: Node.js, Express
- Web3: `@open-wallet-standard/core`, `@xmtp/xmtp-js`

## Project Structure

```text
ows/
  frontend/        # React UI and demo UX
  backend/         # OWS simulation API + policy engine
  package.json     # root scripts (dev/build/health)
```

## Local Run

### Prerequisites

- Node.js LTS
- npm

### Install

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

### Start

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8787`

### Quick Checks

```bash
npm run build
npm run health
```

## API Endpoints

- `GET /api/health`
- `POST /api/agent/opportunity`
- `POST /api/ows/wallet/create`
- `GET /api/ows/wallet/address/:walletId`
- `POST /api/ows/token/create`
- `POST /api/ows/execute`

## Hackathon Submission Notes

Suggested tracks:

- `The Commons` - Group coordination and shared capital
- `The Network` - Agent-to-agent coordination
- `The Exchange` - Autonomous trading and markets (optional third)

One-line judge summary:

> SwarmCapital lets AI propose pooled stablecoin trades while OWS enforces policy-gated execution, proving that autonomous finance can be powerful **and** safe.

Judge demo steps (60 seconds):

1. Click `Scan Opportunities`
2. Click `Approve Latest Proposal` (happy path)
3. Click `Rogue Agent Test` (policy-deny proof)
4. Change `Max Allocation Policy` slider and re-run

## Submission Checklist

- [ ] `npm run dev` runs successfully
- [ ] Happy path demo works end-to-end
- [ ] Rogue Agent Test visibly blocks unsafe allocation
- [ ] Demo mode selected intentionally (randomized or deterministic)
- [ ] 90-second pitch + 3-minute live demo ready
- [ ] 30-second hype video exported
- [ ] GitHub repo is public
- [ ] Submission form completed

## Security Notes

- No audio/music effects are used anywhere in UI.
- This is an in-memory MVP simulation (hackathon-focused).
- Private key material is not exposed to the agent flow.

## License

MIT (project code). Check third-party package licenses separately.
