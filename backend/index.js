const express = require('express')
const cors = require('cors')
const crypto = require('crypto')

const app = express()
const PORT = 8787
const MAX_TX_PERCENT = 10

const POOLS = {
  'eip155:42161': {
    chainName: 'Arbitrum',
    poolAddress: '0xf5fD222d0Feb145fadce4f47Bd7bA96100DAA04C',
    tokens: {
      USDT: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',
      USDC: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
    },
  },
  'eip155:8453': {
    chainName: 'Base',
    poolAddress: '0x8001b576A563D4D3b33bB936FF9e5022ab8aFc5e',
    tokens: {
      USDT: '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2',
      USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    },
  },
  'eip155:56': {
    chainName: 'BNB',
    poolAddress: '0x07163134f1d32358169F46ae98C7d5bA6242fBAE',
    tokens: {
      USDT: '0x55d398326f99059fF775485246999027B3197955',
      USDC: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
    },
  },
}

app.use(cors())
app.use(express.json())

const ledger = {
  wallets: [],
  tokens: [],
  executions: [],
}

const randomId = (prefix) => `${prefix}_${crypto.randomBytes(4).toString('hex')}`
const randomAddress = () => `0x${crypto.randomBytes(20).toString('hex')}`
const toStableAmount = (value) => Number(value || 0).toFixed(2)

const generateScanLogs = (chainId, symbol) => {
  const chain = POOLS[chainId]
  return {
    logs: [
      `[AI] Scanning ${chain.chainName} pools for stablecoin yield routes...`,
      `[AI] Evaluating ${symbol} execution safety against policy boundaries...`,
      `[AI] Identified optimal route at pool ${chain.poolAddress}.`,
      '[OWS] Policy-constrained signing abstraction is ready.',
    ],
  }
}

const evaluatePolicyContext = ({ policyContext, request, chainProfile }) => {
  const errors = []
  const tx = request?.calls?.[0]
  const transactionPolicy = policyContext?.transactionPolicy || {}
  const maxPercent = Number(transactionPolicy.maxTransactionPercent ?? MAX_TX_PERCENT)
  const supportedTokens = transactionPolicy.allowedTokens || ['USDT', 'USDC']
  const allowedChains = transactionPolicy.allowedChainIds || Object.keys(POOLS)

  if (!tx) {
    errors.push('No executable call found in SignAndSendRequest.')
  }

  if (!allowedChains.includes(request?.chainId)) {
    errors.push(`Chain ${request?.chainId} is outside policy scope.`)
  }

  if (!supportedTokens.includes(policyContext?.asset?.symbol)) {
    errors.push(`Asset ${policyContext?.asset?.symbol} is not permitted.`)
  }

  if (Number(policyContext?.allocationPercent || 0) > maxPercent) {
    errors.push(`Allocation exceeds max transaction policy (${maxPercent}%).`)
  }

  if (policyContext?.targetPool !== chainProfile.poolAddress) {
    errors.push('Target pool does not match approved onchain pool address.')
  }

  return {
    approved: errors.length === 0,
    errors,
    maxPercent,
  }
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'swarmcapital-ows-sim',
    timestamp: new Date().toISOString(),
  })
})

app.post('/api/ows/wallet/create', (req, res) => {
  const wallet = {
    id: randomId('wallet'),
    address: randomAddress(),
    provider: 'ows-simulated-signer',
    createdAt: new Date().toISOString(),
  }
  ledger.wallets.push(wallet)
  res.status(201).json({
    command: 'ows wallet create',
    wallet,
    note: 'Wallet creation simulated. No private key material is stored or exposed.',
  })
})

app.get('/api/ows/wallet/address/:walletId', (req, res) => {
  const wallet = ledger.wallets.find((item) => item.id === req.params.walletId)
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet not found.' })
  }
  return res.json({
    command: 'ows wallet address',
    walletId: wallet.id,
    address: wallet.address,
  })
})

app.post('/api/ows/token/create', (req, res) => {
  const { symbol = 'swARM', network = 'Base', supply = 1000000 } = req.body || {}
  const token = {
    id: randomId('token'),
    symbol,
    network,
    supply,
    contractAddress: randomAddress(),
    createdAt: new Date().toISOString(),
  }
  ledger.tokens.push(token)
  res.status(201).json({
    command: 'ows token create',
    token,
  })
})

app.post('/api/ows/execute', (req, res) => {
  const { signAndSendRequest, policyContext } = req.body || {}

  if (!signAndSendRequest || !policyContext) {
    return res.status(400).json({
      error: 'Request must include signAndSendRequest and policyContext objects.',
    })
  }

  const chainProfile = POOLS[signAndSendRequest.chainId]
  if (!chainProfile) {
    return res.status(400).json({ error: `Unsupported chainId ${signAndSendRequest.chainId}.` })
  }

  const scan = generateScanLogs(signAndSendRequest.chainId, policyContext?.asset?.symbol || 'USDC')
  const policyCheck = evaluatePolicyContext({
    policyContext,
    request: signAndSendRequest,
    chainProfile,
  })

  if (!policyCheck.approved) {
    return res.status(422).json({
      status: 'rejected',
      policyContext,
      signAndSendRequest,
      simulationLogs: scan.logs,
      policyResult: {
        allow: false,
        approved: false,
        reasons: policyCheck.errors,
        evaluatedAt: new Date().toISOString(),
      },
      error: 'OWS policy engine rejected this request.',
    })
  }

  const tx = signAndSendRequest.calls[0]
  const execution = {
    txId: randomId('ows_tx'),
    walletAddress: signAndSendRequest.from,
    chainId: signAndSendRequest.chainId,
    chainName: chainProfile.chainName,
    poolAddress: chainProfile.poolAddress,
    target: tx.to,
    data: tx.data,
    value: tx.value || '0x0',
    asset: policyContext.asset.symbol,
    amount: toStableAmount(policyContext.asset.amount),
    allocationPercent: Number(policyContext.allocationPercent),
    strategy: policyContext.strategy,
    signed: false,
    custodyModel: 'ows-delegated-intent',
    createdAt: new Date().toISOString(),
  }
  ledger.executions.push(execution)

  return res.status(200).json({
    status: 'accepted',
    owsSchema: {
      requestType: 'SignAndSendRequest',
      policyType: 'PolicyContext',
    },
    simulationLogs: scan.logs,
    policyResult: {
      allow: true,
      approved: true,
      maxTransactionPercent: policyCheck.maxPercent,
      matchedPool: chainProfile.poolAddress,
      reason: 'Request is within token, chain, pool and allocation policy boundaries.',
      evaluatedAt: new Date().toISOString(),
    },
    execution,
    message: 'Execution simulated without direct key access.',
  })
})

app.post('/api/agent/opportunity', (req, res) => {
  const deterministic = req.query.mode === 'demo' || req.body?.mode === 'demo'

  if (deterministic) {
    return res.status(200).json({
      status: 'ok',
      simulationLogs: [
        '[AI] Demo mode enabled. Returning deterministic proposal for live presentation.',
        '[AI] Scanning Base pools for stablecoin yield routes...',
        '[AI] Identified optimal route at policy-approved pool.',
      ],
      opportunity: {
        id: randomId('proposal'),
        chainId: 'eip155:8453',
        network: 'Base',
        poolAddress: POOLS['eip155:8453'].poolAddress,
        stablecoin: 'USDC',
        tokenAddress: POOLS['eip155:8453'].tokens.USDC,
        allocationPercent: 10,
        amount: 150000,
        expectedApy: '16.8%',
        strategy: 'Concentrated stablecoin carry with protected rebalancing',
        createdAt: new Date().toISOString(),
      },
    })
  }

  const chainIds = Object.keys(POOLS)
  const chainId = chainIds[Math.floor(Math.random() * chainIds.length)]
  const pool = POOLS[chainId]
  const stablecoin = Math.random() > 0.5 ? 'USDT' : 'USDC'
  const scan = generateScanLogs(chainId, stablecoin)
  const allocationPercent = 8 + Math.floor(Math.random() * 3)
  const amount = 100000 + Math.floor(Math.random() * 70000)

  const opportunity = {
    id: randomId('proposal'),
    chainId,
    network: pool.chainName,
    poolAddress: pool.poolAddress,
    stablecoin,
    tokenAddress: pool.tokens[stablecoin],
    allocationPercent,
    amount,
    expectedApy: `${(12 + Math.random() * 8).toFixed(1)}%`,
    strategy:
      stablecoin === 'USDC'
        ? 'Concentrated stablecoin carry with protected rebalancing'
        : 'Funding-rate optimized stablecoin loop',
    createdAt: new Date().toISOString(),
  }

  return res.status(200).json({
    status: 'ok',
    simulationLogs: scan.logs,
    opportunity,
  })
})

app.listen(PORT, () => {
  console.log(`SwarmCapital backend running on http://localhost:${PORT}`)
})
