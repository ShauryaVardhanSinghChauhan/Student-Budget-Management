import { lazy } from 'react';
import { SceneShell } from './SceneShell';
import { formatINR } from '../../lib/money';
import type { StackEnvelopeItem } from './EnvelopeStackCanvas';

const HeroPiggyCanvas = lazy(() => import('./HeroPiggyCanvas'));
const EnvelopeStackCanvas = lazy(() => import('./EnvelopeStackCanvas'));
const ProgressGaugeCanvas = lazy(() => import('./ProgressGaugeCanvas'));
const RolloverFlowCanvas = lazy(() => import('./RolloverFlowCanvas'));
const WalletVaultCanvas = lazy(() => import('./WalletVaultCanvas'));

export function HeroPiggyScene() {
  return (
    <SceneShell
      title="3D Piggy Bank, Rupee Figure & Coin Vault"
      description="Interactive 3D ceramic piggy bank beside a sculptural gold ₹ rupee emblem, coin towers, and floating rupee coins representing your monthly student allowance."
      heightClass="h-72 sm:h-88"
      fallback2D={
        <div className="flex flex-col items-center justify-center gap-3 text-center">
          <svg
            viewBox="0 0 180 140"
            className="w-44 h-36 text-zinc-700 dark:text-red-400"
            role="img"
            aria-label="Piggy bank and rupee coins illustration"
          >
            <ellipse cx="90" cy="126" rx="54" ry="8" className="fill-zinc-300/70 dark:fill-red-500/20" />
            <rect x="64" y="102" width="14" height="20" rx="5" fill="#ec4899" />
            <rect x="104" y="102" width="14" height="20" rx="5" fill="#ec4899" />
            <ellipse cx="90" cy="76" rx="46" ry="34" fill="#f472b6" />
            <ellipse cx="136" cy="78" rx="11" ry="14" fill="#fb7185" />
            <circle cx="138" cy="74" r="2.5" fill="#1e293b" />
            <circle cx="138" cy="82" r="2.5" fill="#1e293b" />
            <circle cx="116" cy="64" r="3.5" fill="#1e293b" />
            <path d="M68 48 L58 30 L78 42 Z" fill="#f472b6" />
            <rect x="78" y="40" width="24" height="5" rx="2" fill="#0f172a" />
            <circle cx="90" cy="22" r="14" fill="#eab308" stroke="#fef08a" strokeWidth="2.5" />
            <text x="90" y="27" textAnchor="middle" fontSize="15" fontWeight="700" fill="#78350f">
              ₹
            </text>
          </svg>
          <p className="text-xs text-slate-600 dark:text-zinc-400 max-w-xs">
            2D preview active — split your allowance into envelopes and keep essentials safe.
          </p>
        </div>
      }
    >
      {({ dpr, paused, isSoftware, onWebGLUnavailable }) => (
        <HeroPiggyCanvas
          dpr={dpr}
          paused={paused}
          isSoftware={isSoftware}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      )}
    </SceneShell>
  );
}

export function EnvelopeStackScene({
  envelopes,
  allowancePaise,
  isRejected,
}: {
  envelopes: StackEnvelopeItem[];
  allowancePaise: number;
  isRejected: boolean;
}) {
  const maxPaise = envelopes.reduce((m, e) => Math.max(m, e.limitPaise), 100000);
  const summaryText =
    envelopes.length === 0
      ? 'No envelopes yet.'
      : envelopes.map((e) => `${e.category}: ${formatINR(e.limitPaise)}`).join(', ');

  return (
    <SceneShell
      title={isRejected ? 'Envelope Stack (Over Allowance!)' : '3D Envelope Allocation'}
      description={`3D bars showing your envelopes: ${summaryText}. ${
        isRejected ? 'Stack is shaking red because allocation exceeds allowance.' : ''
      }`}
      heightClass="h-64 sm:h-72"
      fallback2D={
        <div className="w-full h-full flex flex-col justify-end gap-2">
          {envelopes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center my-auto">
              Add an envelope below to preview its proportion.
            </p>
          ) : (
            <div className="flex items-end justify-center gap-3 h-44 px-2">
              {envelopes.map((env) => {
                const pct = Math.max(12, Math.round((env.limitPaise / Math.max(100, maxPaise)) * 100));
                return (
                  <div key={env.id} className="flex flex-col items-center gap-1.5 flex-1 max-w-20 h-full justify-end">
                    <span className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                      {formatINR(env.limitPaise)}
                    </span>
                    <div
                      className="w-full rounded-t-md transition-all duration-200"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: isRejected ? '#dc2626' : env.color,
                      }}
                    />
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate w-full text-center">
                      {env.category}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      }
    >
      {({ dpr, paused, isSoftware, onWebGLUnavailable }) => (
        <EnvelopeStackCanvas
          dpr={dpr}
          paused={paused}
          isSoftware={isSoftware}
          onWebGLUnavailable={onWebGLUnavailable}
          envelopes={envelopes}
          allowancePaise={allowancePaise}
          isRejected={isRejected}
        />
      )}
    </SceneShell>
  );
}

export function ProgressGaugeScene({
  spentPaise,
  allowancePaise,
}: {
  spentPaise: number;
  allowancePaise: number;
}) {
  const ratio = allowancePaise > 0 ? spentPaise / allowancePaise : 0;
  const pct = Math.round(ratio * 100);
  const strokeColor = ratio > 1 ? '#dc2626' : ratio >= 0.7 ? '#d97706' : '#2563eb';

  return (
    <SceneShell
      title="3D Spent vs Remaining Gauge"
      description={`You have spent ${formatINR(spentPaise)} out of ${formatINR(allowancePaise)} (${pct}%).`}
      heightClass="h-64"
      fallback2D={
        <div className="flex flex-col items-center justify-center gap-2">
          <svg viewBox="0 0 120 120" className="w-36 h-36" role="img" aria-label={`${pct}% spent`}>
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
              strokeWidth="12"
            />
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke={strokeColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${Math.min(100, pct) * 2.89} 289`}
              transform="rotate(-90 60 60)"
            />
            <text
              x="60"
              y="62"
              textAnchor="middle"
              className="fill-slate-900 dark:fill-slate-100 font-mono-num"
              fontSize="18"
              fontWeight="700"
            >
              {pct}%
            </text>
          </svg>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono-num">
            {formatINR(spentPaise)} / {formatINR(allowancePaise)}
          </p>
        </div>
      }
    >
      {({ dpr, paused, isSoftware, onWebGLUnavailable }) => (
        <ProgressGaugeCanvas
          dpr={dpr}
          paused={paused}
          isSoftware={isSoftware}
          onWebGLUnavailable={onWebGLUnavailable}
          spentRatio={ratio}
        />
      )}
    </SceneShell>
  );
}

export function RolloverFlowScene({
  previousRemainingPaise,
  nextAllowancePaise,
  totalPlannedPaise,
}: {
  previousRemainingPaise: number;
  nextAllowancePaise: number;
  totalPlannedPaise: number;
}) {
  const prevRatio = Math.min(1, previousRemainingPaise / Math.max(100000, totalPlannedPaise));
  const totalRatio = Math.min(1, totalPlannedPaise / Math.max(100000, totalPlannedPaise));

  return (
    <SceneShell
      title="3D Rollover Coin Flow"
      description={`Coins flowing from previous month remaining (${formatINR(
        previousRemainingPaise,
      )}) plus next month allowance (${formatINR(nextAllowancePaise)}) into ${formatINR(
        totalPlannedPaise,
      )} total planned funds.`}
      heightClass="h-64 sm:h-72"
      fallback2D={
        <div className="flex items-center justify-center gap-4 sm:gap-8 w-full max-w-md">
          <div className="flex-1 rounded-lg border border-zinc-300 dark:border-red-500/30 bg-[#FFFDF8] dark:bg-black p-3 text-center">
            <div className="text-xs text-stone-500 dark:text-zinc-400">Leftover</div>
            <div className="font-mono-num text-base font-bold text-stone-900 dark:text-red-50 mt-0.5">
              {formatINR(previousRemainingPaise)}
            </div>
          </div>
          <div className="text-zinc-700 dark:text-red-400 font-bold text-lg" aria-hidden="true">
            →
          </div>
          <div className="flex-1 rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/80 dark:bg-red-950/55 p-3 text-center">
            <div className="text-xs text-zinc-700 dark:text-red-300">Next Month Pool</div>
            <div className="font-mono-num text-base font-bold text-zinc-900 dark:text-red-200 mt-0.5">
              {formatINR(totalPlannedPaise)}
            </div>
          </div>
        </div>
      }
    >
      {({ dpr, paused, isSoftware, onWebGLUnavailable }) => (
        <RolloverFlowCanvas
          dpr={dpr}
          paused={paused}
          isSoftware={isSoftware}
          onWebGLUnavailable={onWebGLUnavailable}
          previousRatio={prevRatio}
          totalRatio={totalRatio}
        />
      )}
    </SceneShell>
  );
}

export function WalletVaultScene({
  spentCount,
  totalSpentPaise,
}: {
  spentCount: number;
  totalSpentPaise: number;
}) {
  return (
    <SceneShell
      title="3D Expense Wallet & Rupee Crest"
      description={`Interactive 3D wallet and stacked rupee coins showing ${spentCount} logged expenses totaling ${formatINR(totalSpentPaise)}.`}
      heightClass="h-56 sm:h-64"
      fallback2D={
        <div className="flex items-center justify-center gap-4">
          <div className="w-16 h-12 rounded-xl bg-zinc-700 dark:bg-red-600 text-white flex items-center justify-center font-display text-2xl font-bold shadow">
            ₹
          </div>
          <div>
            <div className="text-xs text-stone-500 dark:text-zinc-400">Logged this month</div>
            <div className="font-mono-num text-lg font-bold text-stone-900 dark:text-red-100">
              {formatINR(totalSpentPaise)}
            </div>
          </div>
        </div>
      }
    >
      {({ dpr, paused, isSoftware, onWebGLUnavailable }) => (
        <WalletVaultCanvas
          dpr={dpr}
          paused={paused}
          isSoftware={isSoftware}
          onWebGLUnavailable={onWebGLUnavailable}
          spentCount={spentCount}
        />
      )}
    </SceneShell>
  );
}
