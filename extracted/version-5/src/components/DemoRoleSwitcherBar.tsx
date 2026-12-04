import React from 'react';
import { FlaskConical } from 'lucide-react';
import { useRbac } from '../context/RbacContext';
import {
  DEMO_ROLE_FIXTURE_ORDER,
  DEMO_ROLE_FIXTURES,
} from '../config/demoRoleFixtures';

/**
 * Development / Demo-only Role Switcher.
 * Automatically disabled in production builds (import.meta.env.DEV === false).
 * Never modifies Firebase Auth claims, Firestore user roles, or localStorage authority.
 */
export const DemoRoleSwitcherBar: React.FC = () => {
  const { demoSwitcherEnabled, activeDemoFixture, selectDemoFixture } = useRbac();

  if (!demoSwitcherEnabled) {
    return null;
  }

  const currentFixture = DEMO_ROLE_FIXTURES[activeDemoFixture];

  return (
    <div className="bg-[#0B192C] text-slate-200 border-b border-white/15 px-4 sm:px-6 lg:px-8 py-2 text-[11px]">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-amber-300 tracking-wide whitespace-nowrap">
            <FlaskConical className="w-3.5 h-3.5 shrink-0" />
            <span>DEMO ROLE SWITCHER – NOT PRODUCTION</span>
          </span>
          <span className="hidden sm:inline text-slate-500">|</span>
          <span className="text-slate-300 truncate">
            Fixture: <strong className="text-white">{currentFixture.assignment.displayName}</strong> —{' '}
            {currentFixture.description}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0" role="group" aria-label="Demo role test fixtures">
          {DEMO_ROLE_FIXTURE_ORDER.map((key) => {
            const entry = DEMO_ROLE_FIXTURES[key];
            const active = activeDemoFixture === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => selectDemoFixture(key)}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : key === 'no_membership'
                    ? 'bg-white/5 text-rose-200 border-white/15 hover:bg-white/10'
                    : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                }`}
              >
                {entry.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
