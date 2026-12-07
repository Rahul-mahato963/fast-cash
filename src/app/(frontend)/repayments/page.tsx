import type { Repayment } from '@/payload-types'
import { Fragment } from 'react'

import { MAX_UPI_PAYMENT_AMOUNT } from '@/lib/paymentLimits'
import { calculateRepaymentPenalty } from '@/lib/repaymentPenalty'

import { Header } from '../components/Header'
import { PageTitle } from '../components/PageTitle'
import { RepaymentPaymentPopover } from '../components/RepaymentPaymentPopover'
import { RepaymentProofUpload } from '../components/RepaymentProofUpload'
import { formatCurrency, formatDate, startCase } from '../lib/format'
import { requireUser } from '../lib/payload'

type ActiveUpiPaymentAccount = {
  googlePayNumber?: string | null
  payeeName: string
  phonePeNumber?: string | null
  upiId: string
}

type PaymentAccountResult = {
  docs: {
    googlePayNumber?: string | null
    payeeName: string
    phonePeNumber?: string | null
    upiId: string
  }[]
}

type LegacyPaymentAccountRow = {
  google_pay_number?: string | null
  payee_name: string
  phone_pe_number?: string | null
  upi_id: string
}

const ROLLOVER_DEFER_THRESHOLD = 10000

const toActiveUpiPaymentAccount = (
  account: PaymentAccountResult['docs'][number],
): ActiveUpiPaymentAccount => ({
  googlePayNumber: account.googlePayNumber,
  payeeName: account.payeeName,
  phonePeNumber: account.phonePeNumber,
  upiId: account.upiId,
})

function getOutstandingAmount(repayment: Repayment) {
  return Math.max(getTotalAmountDue(repayment) - (repayment.amountPaid || 0), 0)
}

function getTotalAmountDue(repayment: Repayment) {
  return repayment.totalAmountDue ?? repayment.amountDue + calculateRepaymentPenalty(repayment.dueDate, repayment.status)
}

function getPenaltyAmount(repayment: Repayment) {
  return repayment.penaltyAmount ?? calculateRepaymentPenalty(repayment.dueDate, repayment.status)
}

function getLoanAmount(repayment: Repayment) {
  if (typeof repayment.application === 'object' && repayment.application.amountRequested) {
    return repayment.application.amountRequested
  }

  return repayment.amountDue
}

function isRepaymentPaid(repayment: Repayment) {
  return repayment.status === 'paid' || (repayment.amountPaid || 0) >= getTotalAmountDue(repayment)
}

function shouldShowRepaymentDetails(repayment: Repayment) {
  return !isRepaymentPaid(repayment)
}

function canPayRepayment(repayment: Repayment) {
  return !isRepaymentPaid(repayment) && repayment.status !== 'waived'
}

function getSuccessfulPaymentAmount(repayment: Repayment) {
  return repayment.amountPaid || getTotalAmountDue(repayment)
}

function canUseRolloverOrDefer(repayment: Repayment) {
  return canPayRepayment(repayment) && getLoanAmount(repayment) > ROLLOVER_DEFER_THRESHOLD
}

function buildUpiPaymentUrl(
  repayment: Repayment,
  paymentAccount: ActiveUpiPaymentAccount,
  transactionNote = `Fast Cash installment ${repayment.installmentNumber}`,
) {
  const payableAmount = Math.min(getOutstandingAmount(repayment), MAX_UPI_PAYMENT_AMOUNT)
  const params = new URLSearchParams({
    pa: paymentAccount.upiId,
    pn: paymentAccount.payeeName,
    am: payableAmount.toFixed(2),
    cu: 'INR',
    tn: transactionNote,
  })

  return `upi://pay?${params.toString()}`
}

async function getLegacyUpiPaymentAccount(
  payload: Awaited<ReturnType<typeof requireUser>>['payload'],
) {
  const pool = payload.db.pool as {
    query: (query: string, values?: unknown[]) => Promise<{ rows: LegacyPaymentAccountRow[] }>
  }

  const activeAccount = await pool.query(`
    SELECT "payee_name", "upi_id"
    FROM "upi_payment_accounts"
    WHERE "show_to_applicants" IS TRUE
    ORDER BY "updated_at" DESC
    LIMIT 1;
  `)

  const account =
    activeAccount.rows[0] ??
    (
      await pool.query(`
    SELECT "payee_name", "upi_id"
    FROM "upi_payment_accounts"
    ORDER BY "updated_at" DESC
    LIMIT 1;
  `)
    ).rows[0]

  if (!account) return null

  return {
    payeeName: account.payee_name,
    upiId: account.upi_id,
  }
}

async function getActiveUpiPaymentAccount(
  payload: Awaited<ReturnType<typeof requireUser>>['payload'],
) {
  try {
    const activePaymentAccounts = await payload.find({
      collection: 'upi-payment-accounts',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        showToApplicants: {
          equals: true,
        },
      },
    })

    const account = activePaymentAccounts.docs[0]

    if (account) {
      return toActiveUpiPaymentAccount(account)
    }

    const fallbackPaymentAccounts = (await payload.find({
      collection: 'upi-payment-accounts',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      sort: '-updatedAt',
    })) as PaymentAccountResult

    const fallbackAccount = fallbackPaymentAccounts.docs[0]

    if (!fallbackAccount) return null

    return toActiveUpiPaymentAccount(fallbackAccount)
  } catch {
    try {
      return await getLegacyUpiPaymentAccount(payload)
    } catch {
      return null
    }
  }
}

function getPaymentOptions(activeUpiPaymentAccount: ActiveUpiPaymentAccount | null) {
  if (!activeUpiPaymentAccount) {
    return []
  }

  return [
    {
      copyLabel: 'Copy UPI',
      label: 'UPI ID',
      value: activeUpiPaymentAccount.upiId,
    },
    activeUpiPaymentAccount.googlePayNumber
      ? {
          copyLabel: 'Copy GPay',
          label: 'Google Pay',
          value: activeUpiPaymentAccount.googlePayNumber,
        }
      : null,
    activeUpiPaymentAccount.phonePeNumber
      ? {
          copyLabel: 'Copy PhonePe',
          label: 'PhonePe',
          value: activeUpiPaymentAccount.phonePeNumber,
        }
      : null,
  ].filter((option) => option !== null)
}

function hasPaymentOptions(activeUpiPaymentAccount: ActiveUpiPaymentAccount | null) {
  return getPaymentOptions(activeUpiPaymentAccount).length > 0
}

function getUpiPaymentUrl(
  repayment: Repayment,
  activeUpiPaymentAccount: ActiveUpiPaymentAccount | null,
  transactionNote?: string,
) {
  if (!activeUpiPaymentAccount) {
    return null
  }

  return buildUpiPaymentUrl(repayment, activeUpiPaymentAccount, transactionNote)
}

function RepaymentPaymentAction({
  activeUpiPaymentAccount,
  align = 'end',
  amountLabel,
  buttonLabel,
  paymentTitle,
  repayment,
  transactionNote,
}: {
  activeUpiPaymentAccount: ActiveUpiPaymentAccount | null
  align?: 'end' | 'start'
  amountLabel?: string
  buttonLabel?: string
  paymentTitle?: string
  repayment: Repayment
  transactionNote?: string
}) {
  const paymentOptions = getPaymentOptions(activeUpiPaymentAccount)
  const upiPaymentUrl = getUpiPaymentUrl(repayment, activeUpiPaymentAccount, transactionNote)

  if (isRepaymentPaid(repayment)) {
    return <RepaymentSuccessMessage align={align} repayment={repayment} />
  }

  if (canPayRepayment(repayment) && hasPaymentOptions(activeUpiPaymentAccount) && upiPaymentUrl) {
    return (
      <RepaymentPaymentPopover
        align={align}
        amountDue={getTotalAmountDue(repayment)}
        amountLabel={amountLabel}
        amountPaid={repayment.amountPaid}
        buttonLabel={buttonLabel}
        installmentNumber={repayment.installmentNumber}
        maxUpiPaymentAmount={MAX_UPI_PAYMENT_AMOUNT}
        paymentOptions={paymentOptions}
        paymentTitle={paymentTitle}
        upiPaymentUrl={upiPaymentUrl}
      />
    )
  }

  return (
    <span className="text-sm font-bold text-[#66746f]">
      {canPayRepayment(repayment) ? 'Payment unavailable' : 'Complete'}
    </span>
  )
}

function RepaymentSuccessMessage({
  align = 'end',
  repayment,
}: {
  align?: 'end' | 'start'
  repayment: Repayment
}) {
  return (
    <div
      className={
        align === 'start' ? 'grid gap-1 justify-items-start' : 'grid gap-1 justify-items-end'
      }
    >
      <div
        className={`grid gap-2 rounded-md border border-[#b8d7c6] bg-[#f0fbf4] px-3 py-3 text-[#145c36] ${
          align === 'start' ? 'justify-items-start text-left' : 'justify-items-end text-right'
        }`}
      >
        <svg
          aria-hidden="true"
          className="h-5 w-5 shrink-0 rounded-full bg-[#145c36] p-1 text-white"
          fill="none"
          viewBox="0 0 24 24"
        >
          <path
            d="M20 6 9 17l-5-5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
        </svg>
        <span className="text-sm font-black">Payment successful</span>
        <span className="text-xs font-bold text-[#34423d]">
          Installment #{repayment.installmentNumber}
        </span>
        <span className="mono text-base font-black text-[#172033]">
          {formatCurrency(getSuccessfulPaymentAmount(repayment))}
        </span>
      </div>
    </div>
  )
}

function RolloverDeferLine({
  activeUpiPaymentAccount,
  repayment,
}: {
  activeUpiPaymentAccount: ActiveUpiPaymentAccount | null
  repayment: Repayment
}) {
  const isEligible = canUseRolloverOrDefer(repayment)
  const options = [
    {
      amountLabel: 'Rollover amount',
      buttonLabel: 'Pay rollover',
      label: 'Rollover',
      note: 'Move this repayment to the next cycle.',
      title: `Rollover installment #${repayment.installmentNumber}`,
      transactionNote: `Fast Cash rollover installment ${repayment.installmentNumber}`,
    },
    {
      amountLabel: 'Differ amount',
      buttonLabel: 'Pay differ',
      label: 'Differ',
      note: 'Take extra time for this repayment.',
      title: `Differ installment #${repayment.installmentNumber}`,
      transactionNote: `Fast Cash differ installment ${repayment.installmentNumber}`,
    },
  ]

  return (
    <article className="card p-4">
      <div>
        <span className="text-xs font-black uppercase tracking-[0.08em] text-[#815a16]">
          Installment #{repayment.installmentNumber}
        </span>
        <h2 className="mt-1 text-xl font-black text-[#172033]">Rollover / Differ option</h2>
        <p className="mt-2 text-sm font-black text-[#172033]">
          If your loan is more than {formatCurrency(ROLLOVER_DEFER_THRESHOLD)}, you can pay rollover
          or differ amount.
        </p>
        <p className="mt-1 text-xs font-bold text-[#66746f]">
          Available amount: {formatCurrency(getOutstandingAmount(repayment))}
        </p>
      </div>

      {isEligible ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {options.map((option) => (
            <div className="rounded-md border border-[#e4d0a3] bg-white p-3" key={option.label}>
              <div className="mb-3">
                <h3 className="text-sm font-black text-[#172033]">{option.label}</h3>
                <p className="mt-1 text-xs font-bold text-[#66746f]">{option.note}</p>
              </div>
              <RepaymentPaymentAction
                activeUpiPaymentAccount={activeUpiPaymentAccount}
                align="start"
                amountLabel={option.amountLabel}
                buttonLabel={option.buttonLabel}
                paymentTitle={option.title}
                repayment={repayment}
                transactionNote={option.transactionNote}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-md border border-[#e4d0a3] bg-white p-3 text-sm font-bold text-[#66746f]">
          Rollover and differ payment is available only when your loan amount is more than{' '}
          {formatCurrency(ROLLOVER_DEFER_THRESHOLD)}.
        </div>
      )}
    </article>
  )
}

export default async function RepaymentsPage() {
  const { payload, payloadConfig, user } = await requireUser()
  const [repayments, activeUpiPaymentAccount] = await Promise.all([
    payload
      .find({
        collection: 'repayments',
        depth: 1,
        limit: 50,
        overrideAccess: false,
        sort: 'dueDate',
        user,
      })
      .then((result) => result.docs as Repayment[]),
    getActiveUpiPaymentAccount(payload),
  ])
  const rolloverDeferRepayments = repayments.filter(canPayRepayment)

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell py-8">
        <PageTitle
          eyebrow="Payment schedule"
          subtitle="Copy the UPI ID, Google Pay number, or PhonePe number to complete your repayment."
          title="Pay using UPI"
        />

        {/* <section className="md:hidden">
          {repayments.length ? (
            <div className="grid gap-3 pb-3">
              {repayments.map((repayment) => (
                <article
                  className="rounded-lg border border-[#d9ded6] bg-[#ebe5e0] p-4 shadow-[0_12px_28px_rgba(31,43,38,0.08)]"
                  key={repayment.id}
                >
                  <div className="grid gap-3">
                    <div>
                      <span className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                        Installment
                      </span>
                      <strong className="mono mt-1 block text-2xl text-[#172033]">
                        #{repayment.installmentNumber}
                      </strong>
                    </div>
                    <span className="w-fit rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                      {startCase(repayment.status)}
                    </span>
                  </div>

                  {shouldShowRepaymentDetails(repayment) ? (
                    <dl className="mt-5 grid gap-3">
                      <div className="rounded-md border border-[#d9ded6] bg-[#fdfbf5] p-3">
                        <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">Due date</dt>
                        <dd className="mt-1 text-sm font-bold text-[#34423d]">{formatDate(repayment.dueDate)}</dd>
                      </div>
                      <div className="rounded-md border border-[#d9ded6] bg-[#fdfbf5] p-3">
                        <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">Paid</dt>
                        <dd className="mono mt-1 text-sm font-bold text-[#34423d]">
                          {formatCurrency(repayment.amountPaid || 0)}
                        </dd>
                      </div>
                      <div className="rounded-md border border-[#d9ded6] bg-[#fdfbf5] p-3">
                        <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">Amount due</dt>
                        <dd className="mono mt-1 text-2xl font-black text-[#172033]">
                          {formatCurrency(getTotalAmountDue(repayment))}
                        </dd>
                        {getPenaltyAmount(repayment) > 0 ? (
                          <dd className="mt-1 text-xs font-semibold text-[#92400e]">
                            Includes {formatCurrency(getPenaltyAmount(repayment))} late penalty
                          </dd>
                        ) : null}
                      </div>
                    </dl>
                  ) : null}

                  <div className="mt-5 grid gap-4 border-t border-[#d9ded6] pt-4">
                    {isRepaymentPaid(repayment) ? null : (
                      <RepaymentProofUpload align="start" repayment={repayment} />
                    )}
                    <RepaymentPaymentAction
                      activeUpiPaymentAccount={activeUpiPaymentAccount}
                      align="start"
                      repayment={repayment}
                    />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <article className="card p-5 text-[#66746f]">No repayment schedule yet.</article>
          )}
        </section> */}

        <section className="md:hidden">
          {repayments.length ? (
            <div className="grid gap-3 pb-3">
              {repayments.map((repayment) => (
                <article
                  className="rounded-lg border border-[#d9ded6] bg-[#ebe5e0] p-4 shadow-[0_12px_28px_rgba(31,43,38,0.08)]"
                  key={repayment.id}
                >
                  <div className="grid gap-3">
                    <div>
                      <span className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                        Installment
                      </span>
                      <strong className="mono mt-1 block text-2xl text-[#172033]">
                        #{repayment.installmentNumber}
                      </strong>
                    </div>
                    <span className="w-fit rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                      {startCase(repayment.status)}
                    </span>
                  </div>

                  {shouldShowRepaymentDetails(repayment) ? (
                    <dl className="mt-5 grid gap-3">
                      <div className="rounded-md border border-[#d9ded6] bg-[#fdfbf5] p-3">
                        <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                          Due date
                        </dt>
                        <dd className="mt-1 text-sm font-bold text-[#34423d]">
                          {formatDate(repayment.dueDate)}
                        </dd>
                      </div>
                      <div className="rounded-md border border-[#d9ded6] bg-[#fdfbf5] p-3">
                        <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                          Paid
                        </dt>
                        <dd className="mono mt-1 text-sm font-bold text-[#34423d]">
                          {formatCurrency(repayment.amountPaid || 0)}
                        </dd>
                      </div>
                      <div className="rounded-md border border-[#d9ded6] bg-[#fdfbf5] p-3">
                        <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                          Amount due
                        </dt>
                        <dd className="mono mt-1 text-2xl font-black text-[#172033]">
                          {formatCurrency(getTotalAmountDue(repayment))}
                        </dd>
                        {getPenaltyAmount(repayment) > 0 ? (
                          <dd className="mt-1 text-xs font-semibold text-[#92400e]">
                            Includes {formatCurrency(getPenaltyAmount(repayment))} late penalty
                          </dd>
                        ) : null}
                      </div>
                    </dl>
                  ) : null}

                  <div className="mt-5 grid gap-4 border-t border-[#d9ded6] pt-4">
                    {isRepaymentPaid(repayment) ? null : (
                      <RepaymentProofUpload align="start" repayment={repayment} />
                    )}
                    <RepaymentPaymentAction
                      activeUpiPaymentAccount={activeUpiPaymentAccount}
                      align="start"
                      repayment={repayment}
                    />

                    {/* ADD FROM HERE: Defer button */}
                    {canPayRepayment(repayment) ? (
                      <RepaymentPaymentAction
                        activeUpiPaymentAccount={activeUpiPaymentAccount}
                        align="start"
                        amountLabel="Defer amount (45%)"
                        buttonLabel="Defer"
                        paymentTitle={`Defer installment #${repayment.installmentNumber}`}
                        repayment={{
                          ...repayment,
                          amountDue: Math.round(getTotalAmountDue(repayment) * 45) / 100,
                          penaltyAmount: 0,
                          totalAmountDue: Math.round(getTotalAmountDue(repayment) * 45) / 100,
                          amountPaid: 0,
                        }}
                        transactionNote={`Fast Cash defer installment ${repayment.installmentNumber}`}
                      />
                    ) : null}
                    {/* ADD UNTIL HERE */}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <article className="card p-5 text-[#66746f]">No repayment schedule yet.</article>
          )}
        </section>

        <section className="card hidden overflow-hidden md:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead className="bg-[#f7f5ef]">
                <tr className="border-b border-[#e4e7df] text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                  <th className="sticky left-0 z-10 bg-[#f7f5ef] p-4">Installment</th>
                  <th className="p-4 whitespace-nowrap">Due date</th>
                  <th className="p-4 text-right">Days left / proof</th>
                  <th className="p-4 whitespace-nowrap">Amount due</th>
                  <th className="p-4 whitespace-nowrap">Paid</th>
                  <th className="p-4 text-right">Status</th>

                  <th className="p-4 text-right">Payment</th>
                  <th className="p-4 text-right">Defer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e7df]">
                {repayments.length ? (
                  repayments.map((repayment) => (
                    <Fragment key={repayment.id}>
                      <tr className="align-top">
                        <td className="sticky left-0 bg-[#ebe5e0] p-4 mono font-black text-[#172033]">
                          #{repayment.installmentNumber}
                        </td>
                        <td className="p-4 whitespace-nowrap text-[#66746f]">
                          {shouldShowRepaymentDetails(repayment)
                            ? formatDate(repayment.dueDate)
                            : null}
                        </td>
                        <td className="p-4 text-right">
                          {isRepaymentPaid(repayment) ? null : (
                            <RepaymentProofUpload repayment={repayment} />
                          )}
                        </td>
                        <td className="p-4 mono whitespace-nowrap font-black text-[#172033]">
                          {shouldShowRepaymentDetails(repayment)
                            ? formatCurrency(getTotalAmountDue(repayment))
                            : null}
                          {shouldShowRepaymentDetails(repayment) && getPenaltyAmount(repayment) > 0 ? (
                            <span className="block text-xs font-semibold text-[#92400e]">
                              +{formatCurrency(getPenaltyAmount(repayment))} penalty
                            </span>
                          ) : null}
                        </td>
                        <td className="p-4 mono whitespace-nowrap text-[#66746f]">
                          {shouldShowRepaymentDetails(repayment)
                            ? formatCurrency(repayment.amountPaid || 0)
                            : null}
                        </td>
                        <td className="p-4 text-right">
                          <span className="rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                            {startCase(repayment.status)}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <RepaymentPaymentAction
                            activeUpiPaymentAccount={activeUpiPaymentAccount}
                            repayment={repayment}
                          />
                        </td>
                        <td className="p-4 text-right">
                          {canPayRepayment(repayment) ? (
                            <RepaymentPaymentAction
                              activeUpiPaymentAccount={activeUpiPaymentAccount}
                              amountLabel="Defer amount (47%)"
                              buttonLabel="Defer"
                              paymentTitle={`Defer installment #${repayment.installmentNumber}`}
                              repayment={{
                                ...repayment,
                                amountDue: Math.round(getTotalAmountDue(repayment) * 47) / 100,
                                penaltyAmount: 0,
                                totalAmountDue: Math.round(getTotalAmountDue(repayment) * 47) / 100,
                                amountPaid: 0,
                              }}
                              transactionNote={`Fast Cash defer installment ${repayment.installmentNumber}`}
                            />
                          ) : null}
                        </td>
                      </tr>
                    </Fragment>
                  ))
                ) : (
                  <tr>
                    <td className="p-5 text-[#66746f]" colSpan={7}>
                      No repayment schedule yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {rolloverDeferRepayments.length ? (
          <section className="mt-6">
            <div className="mb-3">
              <p className="kicker">Extra payment option</p>
              <h2 className="text-2xl font-black text-[#172033]">
                Rollover facility differs based on CIBIL score.
              </h2>
            </div>
            <div className="grid gap-3 pb-3 md:grid-cols-2 md:pb-0">
              {rolloverDeferRepayments.map((repayment) => (
                <RolloverDeferLine
                  activeUpiPaymentAccount={activeUpiPaymentAccount}
                  key={repayment.id}
                  repayment={repayment}
                />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  )
}
