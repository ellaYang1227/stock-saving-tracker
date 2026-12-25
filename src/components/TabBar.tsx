import { NavLink } from 'react-router'
import { TABS } from '@/app/tabs'

/** 底部分頁列：高 78px（含下方 16px），有手勢列的手機下方改用安全區高度 */
export function TabBar() {
  return (
    <nav aria-label="主選單" className="border-t border-line bg-surface-nav px-1 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur-md">
      <ul className="flex">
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
