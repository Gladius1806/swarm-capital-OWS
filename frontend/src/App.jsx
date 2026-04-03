import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bot,
  CircleAlert,
  CircleCheckBig,
  MessageCircleMore,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react'

const SHARED_POOL_USD = 2485000
const TREASURY_ASSET = 'USDC'
const EXECUTOR_WALLET = '0xABCD...9F42'
const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || ''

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

const FALLBACK_POOL = {
  chainId: 'eip155:8453',
  network: 'Base',
  poolAddress: '0x8001b576A563D4D3b33bB936FF9e5022ab8aFc5e',
  stablecoin: 'USDC',
  amount: 150000,
  allocationPercent: 10,
  strategy: 'Concentrated stablecoin carry with protected rebalancing',
}

const FLOW_STEPS = ['Scan complete', 'XMTP proposal sent', 'OWS policy check', 'Execution result']

const initialMessages = [
  {
    id: 'msg-1',
    actor: 'agent',
    text: 'AI agent online. Ready to evaluate cross-chain stablecoin routes.',
    timestamp: '09:42',
  },
  {
    id: 'msg-2',
    actor: 'member',
    text: 'Pool policy acknowledged. Max allocation per transaction is controlled by governance.',
    timestamp: '09:43',
  },
]

const initialFlowState = {
  scanned: false,
  proposed: false,
  policyChecked: false,
  executed: false,
}

function App() {
  const [isScanning, setIsScanning] = useState(false)
  const [demoMode, setDemoMode] = useState(false)
  const [policyLimit, setPolicyLimit] = useState(10)
  const [messages, setMessages] = useState(initialMessages)
  const [proposals, setProposals] = useState([])
  const [activeProposal, setActiveProposal] = useState(null)
  const [showApprovalModal, setShowApprovalModal] = useState(false)
  const [approvalStatus, setApprovalStatus] = useState('idle')
  const [approvalError, setApprovalError] = useState('')
  const [policyAlert, setPolicyAlert] = useState('')
  const [lastExecutionLabel, setLastExecutionLabel] = useState('')
  const [flowState, setFlowState] = useState(initialFlowState)
  const [lastPolicyResult, setLastPolicyResult] = useState(null)

  const latestProposal = proposals[0] || null
  const deployedCapital = useMemo(() => {
    if (!latestProposal || latestProposal.status !== 'approved') return SHARED_POOL_USD
    return SHARED_POOL_USD * (1 - latestProposal.allocationPercent / 100)
  }, [latestProposal])

  const resetDemo = () => {
    setMessages(initialMessages)
    setProposals([])
    setActiveProposal(null)
    setShowApprovalModal(false)
    setApprovalStatus('idle')
    setApprovalError('')
    setPolicyAlert('')
    setLastExecutionLabel('')
    setFlowState(initialFlowState)
    setLastPolicyResult(null)
  }

  const buildApiUrl = (path) => `${API_BASE}${path}`

  const getFallbackOpportunity = () => {
    if (demoMode) {
      return {
        id: `proposal_${Date.now()}`,
        chainId: 'eip155:8453',
        network: 'Base',
        poolAddress: POOLS['eip155:8453'].poolAddress,
        stablecoin: 'USDC',
        tokenAddress: POOLS['eip155:8453'].tokens.USDC,
        allocationPercent: policyLimit,
        amount: 150000,
        expectedApy: '16.8%',
        strategy: 'Concentrated stablecoin carry with protected rebalancing',
        createdAt: new Date().toISOString(),
      }
    }

    const chainIds = Object.keys(POOLS)
    const selectedChain = chainIds[Math.floor(Math.random() * chainIds.length)]
    const stablecoin = Math.random() > 0.5 ? 'USDT' : 'USDC'
    const pool = POOLS[selectedChain]
    return {
      id: `proposal_${Date.now()}`,
      chainId: selectedChain,
      network: pool.chainName,
      poolAddress: pool.poolAddress,
      stablecoin,
      tokenAddress: pool.tokens[stablecoin],
      allocationPercent: policyLimit,
      amount: 100000 + Math.floor(Math.random() * 70000),
      expectedApy: `${(12 + Math.random() * 8).toFixed(1)}%`,
      strategy:
        stablecoin === 'USDC'
          ? 'Concentrated stablecoin carry with protected rebalancing'
          : 'Funding-rate optimized stablecoin loop',
      createdAt: new Date().toISOString(),
    }
  }

  const executeOws = async ({ proposal, allocationPercent }) => {
    const requestBody = {
      signAndSendRequest: {
        chainId: proposal.chainId,
        from: EXECUTOR_WALLET,
        calls: [
          {
            to: proposal.poolAddress,
            data: `0xswap${proposal.stablecoin.toLowerCase()}${proposal.amount}`,
            value: '0x0',
          },
        ],
      },
      policyContext: {
        actor: {
          id: 'agent-swarmalpha',
          role: 'ai-agent',
        },
        targetPool: proposal.poolAddress,
        allocationPercent,
        strategy: proposal.strategy,
        transactionPolicy: {
          maxTransactionPercent: policyLimit,
          allowedTokens: ['USDT', 'USDC'],
          allowedChainIds: ['eip155:42161', 'eip155:8453', 'eip155:56'],
        },
        asset: {
          symbol: proposal.stablecoin,
          amount: proposal.amount,
        },
      },
    }

    try {
      const response = await fetch(buildApiUrl('/api/ows/execute'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      })
      const data = await response.json()
      return { ok: response.ok, data }
    } catch {
      const reasons = []
      const pool = POOLS[proposal.chainId]
      if (!pool) reasons.push(`Chain ${proposal.chainId} is outside policy scope.`)
      if (!['USDT', 'USDC'].includes(proposal.stablecoin)) reasons.push(`Asset ${proposal.stablecoin} is not permitted.`)
      if (allocationPercent > policyLimit) reasons.push(`Allocation exceeds max transaction policy (${policyLimit}%).`)
      if (pool && proposal.poolAddress !== pool.poolAddress) reasons.push('Target pool does not match approved onchain pool address.')

      if (reasons.length > 0) {
        return {
          ok: false,
          data: {
            status: 'rejected',
            error: 'OWS policy engine rejected this request.',
            policyResult: {
              allow: false,
              approved: false,
              reasons,
              evaluatedAt: new Date().toISOString(),
            },
          },
        }
      }

      return {
        ok: true,
        data: {
          status: 'accepted',
          policyResult: {
            allow: true,
            approved: true,
            reason: 'Request is within token, chain, pool and allocation policy boundaries.',
            evaluatedAt: new Date().toISOString(),
          },
          execution: {
            txId: `ows_tx_${Math.random().toString(16).slice(2, 10)}`,
            chainName: pool.chainName,
            chainId: proposal.chainId,
            poolAddress: proposal.poolAddress,
            asset: proposal.stablecoin,
            amount: Number(proposal.amount).toFixed(2),
          },
        },
      }
    }
  }

  const scanOpportunities = async () => {
    if (isScanning) return

    setPolicyAlert('')
    setApprovalError('')
    setIsScanning(true)

    try {
      const modeSuffix = demoMode ? '?mode=demo' : ''
      let result
      try {
        const response = await fetch(buildApiUrl(`/api/agent/opportunity${modeSuffix}`), { method: 'POST' })
        if (!response.ok) throw new Error('Agent scan service unavailable.')
        result = await response.json()
      } catch {
        result = {
          status: 'ok',
          opportunity: getFallbackOpportunity(),
        }
      }
      const opportunity = {
        ...result.opportunity,
        allocationPercent: policyLimit,
        status: 'pending',
        createdLabel: new Date(result.opportunity.createdAt).toLocaleTimeString('tr-TR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          actor: 'agent',
          text: `Yield opportunity found on ${opportunity.network}. Invest ${opportunity.allocationPercent}% from the ${opportunity.stablecoin} pool?`,
          timestamp: opportunity.createdLabel,
        },
      ])
      setProposals((prev) => [opportunity, ...prev.slice(0, 4)])
      setActiveProposal(opportunity)
      setFlowState({ scanned: true, proposed: true, policyChecked: false, executed: false })
      setLastPolicyResult(null)
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-error-${Date.now()}`,
          actor: 'agent',
          text: `Scan failed: ${error.message}`,
          timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setIsScanning(false)
    }
  }

  const openApproval = () => {
    if (!activeProposal) return
    setApprovalError('')
    setApprovalStatus('idle')
    setShowApprovalModal(true)
  }

  const approveProposal = async () => {
    if (!activeProposal) return

    setApprovalStatus('loading')
    setApprovalError('')
    setPolicyAlert('')

    const { ok, data } = await executeOws({
      proposal: activeProposal,
      allocationPercent: activeProposal.allocationPercent,
    })

    if (!ok) {
      setApprovalStatus('error')
      setApprovalError(data.error || 'OWS execution service temporarily unavailable.')
      setFlowState((prev) => ({ ...prev, policyChecked: true, executed: false }))
      setLastPolicyResult(data.policyResult || null)
      return
    }

    setProposals((prev) =>
      prev.map((proposal) =>
        proposal.id === activeProposal.id
          ? { ...proposal, status: 'approved', txRef: data.execution.txId }
          : proposal,
      ),
    )

    setMessages((prev) => [
      ...prev,
      {
        id: `msg-approved-${Date.now()}`,
        actor: 'member',
        text: `Approved. ${activeProposal.amount.toLocaleString('en-US')} ${activeProposal.stablecoin} executed by OWS (${data.execution.txId}).`,
        timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      },
    ])
    setLastExecutionLabel(`${data.execution.amount} ${data.execution.asset} on ${data.execution.chainName}`)
    setApprovalStatus('success')
    setFlowState({ scanned: true, proposed: true, policyChecked: true, executed: true })
    setLastPolicyResult(data.policyResult || null)
    setTimeout(() => setShowApprovalModal(false), 700)
  }

  const runRogueAgentTest = async () => {
    const source = activeProposal || FALLBACK_POOL
    setPolicyAlert('')
    setApprovalError('')

    const { ok, data } = await executeOws({
      proposal: source,
      allocationPercent: 100,
    })

    if (ok) return

    setPolicyAlert(
      `TRANSACTION BLOCKED BY OWS POLICY. Agent attempted to exceed ${policyLimit}% pool limit.`,
    )
    setLastPolicyResult(data.policyResult || null)
    setFlowState((prev) => ({ ...prev, policyChecked: true, executed: false }))
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-rogue-${Date.now()}`,
        actor: 'agent',
        text: 'Rogue agent simulation failed as expected. Policy guardrails blocked the transaction.',
        timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  return (
    <div className="min-h-screen bg-slate-50 text-gray-900">
      <main className="mx-auto max-w-7xl px-6 pb-20 pt-12 lg:px-10">
        <motion.header
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-1 text-sm font-medium text-slate-600">
                <Sparkles className="h-4 w-4" />
                SwarmCapital · OWS + XMTP
              </p>
              <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Autonomous Shared Capital Dashboard</h1>
              <p className="mt-4 max-w-2xl text-lg text-slate-600">
                Light, transparent and policy-first treasury coordination for pooled USDT/USDC capital.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={scanOpportunities}
                disabled={isScanning}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gray-900 px-6 py-3 text-base font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ScanSearch className="h-5 w-5" />
                {isScanning ? 'Scanning...' : 'Scan Opportunities'}
              </button>
              <button
                type="button"
                onClick={() => setDemoMode((prev) => !prev)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Demo Mode: {demoMode ? 'Deterministic' : 'Randomized'}
              </button>
              <div className="rounded-xl border border-slate-300 bg-white px-4 py-2">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Max Allocation Policy
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="5"
                    max="25"
                    step="1"
                    value={policyLimit}
                    onChange={(event) => setPolicyLimit(Number(event.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200"
                  />
                  <span className="w-14 text-right text-sm font-semibold text-slate-700">{policyLimit}%</span>
                </div>
              </div>
            </div>
          </div>
        </motion.header>

        {policyAlert ? (
          <div className="mt-6 rounded-2xl border border-rose-300 bg-rose-50 p-5 text-base font-semibold text-rose-700">{policyAlert}</div>
        ) : null}

        <section className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <Badge text="Private Key Never Exposed" />
          <Badge text="Human Approval via XMTP" />
          <Badge text="OWS Policy Gate Active" />
          <Badge text="CAIP Chain IDs Enforced" />
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <StatCard
            title="Total Assets Under Management"
            value={`${deployedCapital.toLocaleString('en-US')} ${TREASURY_ASSET}`}
            subtitle="Shared stablecoin treasury"
            icon={Wallet}
          />
          <StatCard title="Active Agent" value="SwarmAlpha · Online" subtitle="Autonomous strategy evaluator" icon={Bot} />
          <StatCard
            title="Latest Execution"
            value={lastExecutionLabel || 'Pending Approval'}
            subtitle="OWS SignAndSendRequest flow"
            icon={ShieldCheck}
          />
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <InfoCard
              title="AI Agent Status"
              body="Scanning >1000 historical USDT/USDC transactions on Arbitrum, Base, and BNB..."
            />
            <InfoCard
              title="Decision Signal"
              body={isScanning ? 'Identifying optimal yield route...' : 'Identified optimal yield route with policy-safe allocation.'}
            />
            <InfoCard
              title="Policy Guardrail"
              body={`OWS enforces hard limits on each transaction before execution can proceed. Current max allocation is ${policyLimit}%.`}
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={runRogueAgentTest}
                className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                Rogue Agent Test
              </button>
              <button
                type="button"
                onClick={resetDemo}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Reset Demo
              </button>
            </div>

            <FlowTimeline flowState={flowState} />
            <PolicyPanel policyResult={lastPolicyResult} />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
            <div className="mb-4 flex items-center gap-2">
              <MessageCircleMore className="h-5 w-5 text-slate-600" />
              <h2 className="text-xl font-semibold">XMTP Approval Chat</h2>
            </div>
            <div className="h-[360px] space-y-3 overflow-auto rounded-2xl bg-slate-50 p-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[88%] rounded-3xl px-4 py-3 text-sm leading-relaxed ${
                    message.actor === 'agent'
                      ? 'rounded-bl-md bg-slate-200 text-slate-800'
                      : 'ml-auto rounded-br-md bg-blue-500 text-white'
                  }`}
                >
                  <p>{message.text}</p>
                  <span className={`mt-1 block text-[11px] ${message.actor === 'agent' ? 'text-slate-500' : 'text-blue-100'}`}>
                    {message.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <h2 className="text-xl font-semibold">Recent Proposals</h2>
            <div className="mt-4 space-y-3">
              {proposals.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                  Scan başlatıldığında AI yatırım teklifini burada gösterir.
                </p>
              ) : (
                proposals.map((proposal) => (
                  <div key={proposal.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-base font-semibold">{proposal.network}</p>
                    <p className="mt-1 text-sm text-slate-600">{proposal.strategy}</p>
                    <p className="mt-2 text-sm font-medium text-slate-800">
                      {proposal.amount.toLocaleString('en-US')} {proposal.stablecoin}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">Expected APY: {proposal.expectedApy}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Allocation: {proposal.allocationPercent}% · {proposal.status.toUpperCase()}
                    </p>
                  </div>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={openApproval}
              disabled={!activeProposal}
              className="mt-4 w-full rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Approve Latest Proposal
            </button>
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h2 className="text-3xl font-semibold tracking-tight">FAQ</h2>
          <div className="mt-6 space-y-6">
            <FaqItem
              question="What is SwarmCapital?"
              answer="It is an autonomous shared capital manager. Users pool USDT/USDC, and an AI agent finds the best yield opportunities across EVM chains."
            />
            <FaqItem
              question="How does the AI trade without private keys?"
              answer="By utilizing OWS (@open-wallet-standard/core). The AI only proposes transactions. Once humans approve via XMTP, OWS securely enforces hard-coded policy limits (e.g., max 10% pool allocation) and executes the trade without exposing private keys."
            />
          </div>
        </section>
      </main>

      <p className="pointer-events-none fixed bottom-5 right-6 text-xl font-medium tracking-wide text-slate-500 opacity-50">
        OWS Hackat
      </p>

      <AnimatePresence>
        {showApprovalModal && activeProposal && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-7 shadow-xl"
            >
              <div className="mb-4 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-slate-700" />
                <h3 className="text-xl font-semibold">OWS Security Confirmation</h3>
              </div>
              <p className="text-base text-slate-600">
                Max transaction threshold policy:{' '}
                <span className="font-semibold text-slate-900">{policyLimit}%</span>
              </p>
              <p className="mt-3 rounded-2xl bg-slate-100 p-4 text-sm text-slate-700">
                Approve {activeProposal.amount.toLocaleString('en-US')} {activeProposal.stablecoin} deployment on{' '}
                {activeProposal.network} for {activeProposal.allocationPercent}% allocation?
              </p>

              {approvalError ? (
                <p className="mt-3 flex items-center gap-2 text-sm font-medium text-rose-600">
                  <CircleAlert className="h-4 w-4" />
                  {approvalError}
                </p>
              ) : null}

              {approvalStatus === 'success' ? (
                <p className="mt-3 flex items-center gap-2 text-sm font-medium text-emerald-600">
                  <CircleCheckBig className="h-4 w-4" />
                  Execution simulated successfully.
                </p>
              ) : null}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowApprovalModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={approveProposal}
                  disabled={approvalStatus === 'loading'}
                  className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {approvalStatus === 'loading' ? 'Executing...' : 'Approve'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Badge({ text }) {
  return <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 border border-emerald-200">{text}</span>
}

function FlowTimeline({ flowState }) {
  const stepStatus = [flowState.scanned, flowState.proposed, flowState.policyChecked, flowState.executed]
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold">Execution Timeline</h3>
      <div className="mt-3 space-y-2">
        {FLOW_STEPS.map((step, idx) => (
          <div key={step} className="flex items-center gap-3 text-sm">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${stepStatus[idx] ? 'bg-emerald-500' : 'bg-slate-300'}`} />
            <span className={stepStatus[idx] ? 'text-slate-900 font-medium' : 'text-slate-500'}>{step}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PolicyPanel({ policyResult }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold">Policy Explain</h3>
      {!policyResult ? <p className="mt-2 text-sm text-slate-500">Henüz policy sonucu oluşmadı.</p> : null}
      {policyResult ? (
        <div className="mt-3 space-y-2 text-sm">
          <p>
            Verdict:{' '}
            <span className={policyResult.allow ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>
              {policyResult.allow ? 'ALLOW' : 'DENY'}
            </span>
          </p>
          {policyResult.reason ? <p className="text-slate-700">{policyResult.reason}</p> : null}
          {Array.isArray(policyResult.reasons) && policyResult.reasons.length > 0 ? (
            <ul className="list-disc pl-5 text-rose-700">
              {policyResult.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}
          {policyResult.evaluatedAt ? <p className="text-xs text-slate-500">Evaluated: {policyResult.evaluatedAt}</p> : null}
        </div>
      ) : null}
    </div>
  )
}

function StatCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <Icon className="h-5 w-5 text-slate-500" />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
    </div>
  )
}

function InfoCard({ title, body }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-base text-slate-600">{body}</p>
    </div>
  )
}

function FaqItem({ question, answer }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <p className="text-lg font-semibold text-slate-900">Q: {question}</p>
      <p className="mt-2 text-base leading-relaxed text-slate-700">A: {answer}</p>
    </div>
  )
}

export default App
