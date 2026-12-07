

// import Link from 'next/link'

// import type { User } from '@/payload-types'

// import { LogoutButton } from './LogoutButton'
// import { PwaInstallButton } from './PwaInstallButton'

// type HeaderProps = {
//   adminPath: string
//   user?: User | null
// }

// const navItems = [
//   ['Home', '/'],
//   ['Dashboard', '/dashboard'],
//   ['KYC', '/kyc'],
//   ['Apply', '/apply'],
//   ['Repayments', '/repayments'],
// ]

// const statusDotColors: Record<string, string> = {
//   approved: 'bg-[#4ade80]',
//   notStarted: 'bg-[#8ea69c]',
//   pending: 'bg-[#facc15]',
//   rejected: 'bg-[#f87171]',
//   submitted: 'bg-[#facc15]',
//   verified: 'bg-[#4ade80]',
// }

// export function Header({ adminPath: _adminPath, user }: HeaderProps) {
//   const visibleNavItems =
//     user?.role === 'admin' || user?.role === 'loanOfficer'
//       ? [
//           ['Officer', '/officer'],
//           ['Paid', '/officer?repayments=paid'],
//           ['Not Started', '/officer?status=notStarted'],
//         ]
//       : navItems

//   const kycStatus = user?.kycStatus || 'notStarted'

//   return (
// <header className="sticky top-0 z-20 border-b border-white/10 bg-zinc-900/95 text-white shadow-[0_1px_0_rgba(0,0,0,0.25)] backdrop-blur">      <div className="page-shell flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between lg:py-3.5">    
//       <div className="flex items-center justify-between gap-3">
//           <Link className="flex items-center gap-3" href="/">
//             <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#145c54] text-lg font-black text-white shadow-[0_8px_18px_rgba(0,0,0,0.28)]">
//               SL
//             </span>
//             <span>
//               <strong className="block text-base leading-tight text-white">Secure-Loan</strong>
//               <small className="block text-xs font-bold uppercase tracking-[0.14em] text-[#8ea69c]">
//                 Trusted Lending
//               </small>
//             </span>
//           </Link>
//           <div className="lg:hidden">
//             <PwaInstallButton />
//           </div>
//         </div>

//         <nav
//           aria-label="Primary navigation"
//           className="grid grid-cols-3 gap-2 lg:flex lg:grid-cols-none lg:items-center lg:gap-1"
//         >
//           {visibleNavItems.map(([label, href]) => (
//             <Link
//               className="flex min-h-11 items-center justify-center rounded-full bg-[#343434] px-3 py-2 text-center text-sm font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:bg-[#454545] lg:min-h-0 lg:bg-transparent lg:px-3.5 lg:font-bold lg:text-[#c7cdd6] lg:shadow-none lg:hover:bg-[#252525] lg:hover:text-white"
//               href={href}
//               key={href}
//             >
//               {label}
//             </Link>
//           ))}
//           {!user ? (
//             <>
//               <Link
//                 className="flex min-h-11 items-center justify-center rounded-full bg-[#343434] px-3 py-2 text-center text-sm font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:bg-[#454545] lg:hidden"
//                 href="/login"
//               >
//                 Login
//               </Link>
//               <Link
//                 className="flex min-h-11 items-center justify-center rounded-full bg-[#343434] px-3 py-2 text-center text-sm font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:bg-[#454545] lg:hidden"
//                 href="/register"
//               >
//                 Register
//               </Link>
//             </>
//           ) : null}
//           <div className="hidden lg:ml-1 lg:block">
//             <PwaInstallButton />
//           </div>
//           {/* <Link
//             className="whitespace-nowrap rounded-md border border-[#c89536] px-3 py-1.5 text-sm font-extrabold text-[#815a16] hover:bg-[#fff5df]"
//             href={adminPath}
//           >
//             Admin
//           </Link> */}
//         </nav>

//         {user ? (
//           <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3 lg:hidden">
//             <span className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-[#c7cdd6]">
//               <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotColors[kycStatus] ?? statusDotColors.notStarted}`} />
//               <span className="truncate">{user.email}</span>
//             </span>
//             <LogoutButton />
//           </div>
//         ) : null}

//         <div className="hidden items-center gap-3 lg:flex">
//           {user ? (
//             <>
//               <div className="flex items-center gap-3 border-l border-[#293449] pl-4">
//                 <span className="max-w-[190px] truncate text-sm font-semibold text-[#c7cdd6]">
//                   {user.email}
//                 </span>
//                 <span className="flex items-center gap-1.5 rounded-full bg-[#1f2a40] px-3 py-1 text-xs font-extrabold text-[#7fd4bf]">
//                   <span className={`h-1.5 w-1.5 rounded-full ${statusDotColors[kycStatus] ?? statusDotColors.notStarted}`} />
//                   {kycStatus}
//                 </span>
//                 <LogoutButton />
//               </div>
//             </>
//           ) : (
//             <div className="flex items-center gap-2 border-l border-[#293449] pl-4">
//               <Link
//                 className="btn-ghost min-h-0 border-[#3a4558] px-4 py-1.5 text-sm text-white hover:bg-[#1f2a40]"
//                 href="/login"
//               >
//                 Login
//               </Link>
//               <Link className="btn-primary min-h-0 px-4 py-1.5 text-sm" href="/register">
//                 Register
//               </Link>
//             </div>
//           )}
//         </div>
//       </div>
//     </header>
//   )
// }

import Link from 'next/link'

import type { User } from '@/payload-types'

import { LogoutButton } from './LogoutButton'
import { PwaInstallButton } from './PwaInstallButton'

type HeaderProps = {
  adminPath: string
  user?: User | null
}

const navItems = [
  ['Dashboard', '/dashboard'],
  ['KYC', '/kyc'],
  ['Apply', '/apply'],
  ['Repayments', '/repayments'],
]

const statusDotColors: Record<string, string> = {
  approved: 'bg-[#4ade80]',
  notStarted: 'bg-[#8ea69c]',
  pending: 'bg-[#facc15]',
  rejected: 'bg-[#f87171]',
  submitted: 'bg-[#facc15]',
  verified: 'bg-[#4ade80]',
}

export function Header({ adminPath: _adminPath, user }: HeaderProps) {
  const visibleNavItems =
    user?.role === 'admin' || user?.role === 'loanOfficer'
      ? [
          ['Officer', '/officer'],
          ['Paid', '/officer?repayments=paid'],
          ['Not Started', '/officer?status=notStarted'],
        ]
      : navItems

  const kycStatus = user?.kycStatus || 'notStarted'

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-zinc-900/95 text-white shadow-[0_1px_0_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="page-shell flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between lg:py-3.5">
        <div className="flex items-center justify-between gap-3">
          <Link className="flex items-center gap-3" href="/">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#d4af37] text-lg font-black text-[#172033] shadow-[0_8px_18px_rgba(0,0,0,0.28)]">
              FC
            </span>
            <span>
              <strong className="block text-base leading-tight text-[#d4af37]">Fast Cash</strong>
              <small className="block text-xs font-bold uppercase tracking-[0.14em] text-[#8ea69c]">
                Trusted Lending
              </small>
            </span>
          </Link>
          <div className="lg:hidden">
            <PwaInstallButton />
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="grid grid-cols-3 gap-2 lg:flex lg:grid-cols-none lg:items-center lg:gap-1"
        >
          {visibleNavItems.map(([label, href]) => (
            <Link
              className="flex min-h-11 items-center justify-center rounded-full bg-[#343434] px-3 py-2 text-center text-sm font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:bg-[#454545] lg:min-h-0 lg:bg-transparent lg:px-3.5 lg:font-bold lg:text-[#c7cdd6] lg:shadow-none lg:hover:bg-[#252525] lg:hover:text-white"
              href={href}
              key={href}
            >
              {label}
            </Link>
          ))}
          {user ? <LogoutButton /> : null}
          {!user ? (
            <>
              <Link
                className="flex min-h-11 items-center justify-center rounded-full bg-[#343434] px-3 py-2 text-center text-sm font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:bg-[#454545] lg:hidden"
                href="/login"
              >
                Login
              </Link>
              <Link
                className="flex min-h-11 items-center justify-center rounded-full bg-[#343434] px-3 py-2 text-center text-sm font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:bg-[#454545] lg:hidden"
                href="/register"
              >
                Register
              </Link>
            </>
          ) : null}
          <div className="hidden lg:ml-1 lg:block">
            <PwaInstallButton />
          </div>
          {/* <Link
            className="whitespace-nowrap rounded-md border border-[#c89536] px-3 py-1.5 text-sm font-extrabold text-[#815a16] hover:bg-[#fff5df]"
            href={adminPath}
          >
            Admin
          </Link> */}
        </nav>

        {/* {user ? (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3 lg:hidden">
            <span className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-[#c7cdd6]">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotColors[kycStatus] ?? statusDotColors.notStarted}`} />
              <span className="truncate">{user.email}</span>
            </span>
          </div>
        ) : null} */}

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              <div className="flex items-center gap-3 border-l border-[#293449] pl-4">
                <span className="max-w-[190px] truncate text-sm font-semibold text-[#c7cdd6]">
                  {user.email}
                </span>
                <span className="flex items-center gap-1.5 rounded-full bg-[#1f2a40] px-3 py-1 text-xs font-extrabold text-[#7fd4bf]">
                  <span className={`h-1.5 w-1.5 rounded-full ${statusDotColors[kycStatus] ?? statusDotColors.notStarted}`} />
                  {kycStatus}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 border-l border-[#293449] pl-4">
              <Link
                className="btn-ghost min-h-0 border-[#3a4558] px-4 py-1.5 text-sm text-white hover:bg-[#1f2a40]"
                href="/login"
              >
                Login
              </Link>
              <Link className="btn-primary min-h-0 px-4 py-1.5 text-sm" href="/register">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
