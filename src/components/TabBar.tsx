import { NavLink } from 'react-router'
import { TABS } from '@/app/tabs'

/** 底部分頁列：有手勢列的手機高 78px，和原型相同（下方 16px 就是手勢列的位置）；沒有手勢列時 62px。底色滿版，分頁和頁面內容同寬 */
export function TabBar() {
  return (
    <nav aria-label="主選單" className="border-t border-line bg-surface-nav pt-2 pb-[min(16px,env(safe-area-inset-bottom))] backdrop-blur-md">
      <ul className="page-column flex px-[max(0.25rem,env(safe-area-inset-left),env(safe-area-inset-right))]">
        {TABS.map((tab) => (
          <li key={tab.path} className="flex-1">
            <NavLink
              to={tab.path}
              end={tab.path === '/'}
              className={({ isActive }) =>
                `flex h-[53px] flex-col items-center gap-0.5 pt-1 text-[11px] leading-[17px] ${isActive ? 'font-bold text-accent text-shadow-tab' : 'text-mute'}`
              }
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[22px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={tab.icon} />
              </svg>
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
