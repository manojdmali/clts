// The flow across every office, phase by phase. With a child, each task also says how far that child is.

import { ArrowRight, Check, Circle, CircleAlert, CircleDot, Minus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { roleLook } from '../../components/roleLook.ts'
import { FLOW_LANES, FLOW_PHASES, FLOW_PRIVACY } from '../../data/flowMap.ts'
import type { Text } from '../../data/architecture.ts'
import type { WorkState } from '../../store/childWork.ts'
import { flowStates, laneOf } from '../../store/flowState.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase } from '../../store/types.ts'

const LOOK: Record<WorkState, { icon: typeof Check; box: string; text: string }> = {
  done: { icon: Check, box: 'border-brand-600 bg-brand-50', text: 'text-brand-800' },
  now: { icon: CircleDot, box: 'border-amber-500 bg-amber-50', text: 'text-amber-900' },
  gap: { icon: CircleAlert, box: 'border-slate-400 bg-white', text: 'text-slate-700' },
  later: { icon: Circle, box: 'border-slate-300 bg-white', text: 'text-slate-600' },
  none: { icon: Minus, box: 'border-dashed border-slate-400 bg-white', text: 'text-slate-600' },
}

export function FlowMap({ childCase }: { childCase?: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, settings } = useStore()
  const tx = (text: Text) => (locale === 'hi' ? text.hi : text.en)
  const states = user && childCase ? flowStates(user, childCase, settings) : {}
  const mine = user && childCase ? laneOf(user.role) : null
  return (
    <section aria-labelledby="flow-map" className="grid min-w-0 gap-2 rounded-2xl border border-slate-200 bg-white p-3">
      <h2 id="flow-map" className="text-lg font-bold">{t('flow.title')}</h2>
      <p className="text-sm text-slate-700">{t(childCase ? 'flow.ledeChild' : 'flow.lede')}</p>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('flow.title')}>
        <table className="w-full min-w-[68rem] table-fixed border-separate border-spacing-y-1 text-left">
          <thead>
            <tr>
              <th className="w-32 px-2 text-sm">{t('flow.office')}</th>
              {FLOW_PHASES.map((phase, index) => (
                <th key={phase.name.en} scope="col" className="border-l border-white bg-ink px-2 py-1.5 align-top text-sm text-white">
                  {index + 1}. {tx(phase.name)}
                  <span className="block text-xs font-normal">{tx(phase.time)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FLOW_LANES.map((lane) => (
              <tr key={lane.key} data-lane={lane.key} className="align-top">
                <th scope="row" className={`sticky left-0 z-10 rounded-l-lg px-2 py-2 text-sm font-bold ${roleLook(lane.role).chip}`}>
                  {tx(lane.name)}
                  {mine === lane.key ? <span className="mt-1 block w-fit rounded bg-brand-700 px-1.5 py-0.5 text-xs text-white">{t('childwork.you')}</span> : null}
                </th>
                {FLOW_PHASES.map((phase, index) => {
                  const tasks = lane.tasks.filter((task) => task.phase === index + 1)
                  return (
                    <td key={phase.name.en} className="border-l border-dashed border-slate-300 bg-slate-50 p-1">
                      <ol className="grid gap-1">
                        {tasks.map((task) => {
                          const state = states[task.key]
                          const { icon: Icon, box, text } = LOOK[state ?? 'later']
                          const next = task.to ? FLOW_LANES.find((item) => item.key === task.to) : undefined
                          return (
                            <li key={task.key} data-task={task.key} data-state={state} className={`rounded-lg border px-2 py-1.5 text-sm leading-snug ${box}`}>
                              {tx(task.text)}
                              {state ? <span className={`mt-0.5 flex items-center gap-1 text-xs font-bold ${text}`}><Icon aria-hidden size={13} /> {t(`flow.state.${state}`)}</span> : null}
                              {next ? <span className="mt-0.5 flex items-start gap-1 text-xs font-semibold text-slate-700"><ArrowRight aria-hidden size={13} className="mt-0.5 shrink-0" /> {t('flow.to', { office: tx(next.short) })}</span> : null}
                            </li>
                          )
                        })}
                      </ol>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-700">{tx(FLOW_PRIVACY)}</p>
    </section>
  )
}
