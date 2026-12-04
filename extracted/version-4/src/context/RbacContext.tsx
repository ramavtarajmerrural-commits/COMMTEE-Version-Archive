import React, { createContext, useContext, useMemo, useState, useCallback, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useCommtee } from './CommteeContext';
import {
  DEMO_ROLE_FIXTURES,
  DemoFixtureKey,
  IS_DEMO_ROLE_SWITCHER_ENABLED,
} from '../config/demoRoleFixtures';
import {
  EffectiveRole,
  GroupMembership,
  UserRoleAssignment,
} from '../types/roles';
import {
  getAccessibleGroupIds,
  getActiveGroupMembership,
  getDefaultAuthorizedView,
  getEffectiveRoleForGroup,
} from '../utils/permissionUtils';

interface RbacContextValue {
  /** Active role assignment used by all permission guards (never loaded from localStorage). */
  assignment: UserRoleAssignment | null;
  /** Currently selected committee group ID from CommteeContext. */
  activeGroupId: string;
  /** Active membership in the currently selected committee group (null if none). */
  activeMembership: GroupMembership | null;
  /** Effective display role for the active group (or platform/unassigned). */
  effectiveRole: EffectiveRole;
  /** List of group IDs where the active user has valid active membership. */
  accessibleGroupIds: string[];
  /** Whether the dev/demo role switcher is enabled by build configuration. */
  demoSwitcherEnabled: boolean;
  /** Currently selected demo fixture key (dev/demo mode only). */
  activeDemoFixture: DemoFixtureKey;
  /** Switch demo fixture in memory ONLY (never touches Firebase Auth or Firestore). */
  selectDemoFixture: (fixture: DemoFixtureKey) => void;
  /** Register newly created group membership in memory for demo testing only. */
  registerDemoCreatedGroup: (groupId: string) => void;
}

const RbacContext = createContext<RbacContextValue | null>(null);

export const RbacProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile } = useAuth();
  const { state, setActiveGroupId, setActiveView } = useCommtee();

  // Held strictly in React memory (never persisted to or trusted from localStorage).
  const [activeDemoFixture, setActiveDemoFixture] = useState<DemoFixtureKey>('main_admin');
  const [extraDemoGroupIds, setExtraDemoGroupIds] = useState<string[]>([]);

  const assignment: UserRoleAssignment | null = useMemo(() => {
    if (IS_DEMO_ROLE_SWITCHER_ENABLED) {
      const base = DEMO_ROLE_FIXTURES[activeDemoFixture].assignment;
      if (extraDemoGroupIds.length === 0 || (activeDemoFixture !== 'main_admin' && activeDemoFixture !== 'co_admin')) {
        return base;
      }
      const added: GroupMembership[] = extraDemoGroupIds
        .filter((gid) => !base.memberships.some((m) => m.groupId === gid))
        .map((gid) => ({
          membershipId: `mem-${gid}-${base.uid}`,
          groupId: gid,
          uid: base.uid,
          displayName: base.displayName,
          memberAccountId: base.uid === 'demo-uid-sunil' ? 'M-101' : 'M-102',
          role: activeDemoFixture === 'main_admin' ? 'main_admin' : 'co_admin',
          status: 'active',
          assignedAt: new Date().toISOString(),
          eligibleForWithdrawal: true,
        }));
      return {
        ...base,
        memberships: [...base.memberships, ...added],
      };
    }

    // Production fail-closed assignment derived strictly from authenticated Firebase session/profile.
    // Never trusts localStorage or client-selected roles.
    if (!user) return null;
    return {
      uid: user.uid,
      displayName: profile?.displayName || user.displayName || user.email || 'Authenticated User',
      email: profile?.email || user.email || '',
      appRole: profile?.globalRole === 'master_creator' ? 'master_creator' : 'user',
      memberships: [],
      isDemoFixture: false,
    };
  }, [activeDemoFixture, extraDemoGroupIds, user, profile]);

  const accessibleGroupIds = useMemo(
    () => getAccessibleGroupIds(assignment),
    [assignment]
  );

  // Keep activeGroupId synchronized to a group the user actually has access to when switching roles
  useEffect(() => {
    if (!assignment) return;
    if (accessibleGroupIds.length > 0 && !accessibleGroupIds.includes(state.activeGroupId)) {
      setActiveGroupId(accessibleGroupIds[0]);
    }
  }, [assignment, accessibleGroupIds, state.activeGroupId, setActiveGroupId]);

  const activeMembership = useMemo(
    () => getActiveGroupMembership(assignment, state.activeGroupId),
    [assignment, state.activeGroupId]
  );

  const effectiveRole: EffectiveRole = useMemo(
    () => getEffectiveRoleForGroup(assignment, state.activeGroupId),
    [assignment, state.activeGroupId]
  );

  const selectDemoFixture = useCallback(
    (fixture: DemoFixtureKey) => {
      if (!IS_DEMO_ROLE_SWITCHER_ENABLED) return;
      setActiveDemoFixture(fixture);
      const nextAssignment = DEMO_ROLE_FIXTURES[fixture].assignment;
      const nextGroupIds = getAccessibleGroupIds(nextAssignment);
      const nextGroupId = nextGroupIds.includes(state.activeGroupId)
        ? state.activeGroupId
        : (nextGroupIds[0] ?? state.activeGroupId);

      if (nextGroupIds.length > 0 && nextGroupId !== state.activeGroupId) {
        setActiveGroupId(nextGroupId);
      }

      // Navigate cleanly to the selected demo role's authorized landing view
      const landingView = getDefaultAuthorizedView(nextAssignment, nextGroupId);
      setActiveView(landingView);
    },
    [state.activeGroupId, setActiveGroupId, setActiveView]
  );

  const registerDemoCreatedGroup = useCallback((groupId: string) => {
    if (!IS_DEMO_ROLE_SWITCHER_ENABLED) return;
    setExtraDemoGroupIds((prev) => (prev.includes(groupId) ? prev : [...prev, groupId]));
  }, []);

  return (
    <RbacContext.Provider
      value={{
        assignment,
        activeGroupId: state.activeGroupId,
        activeMembership,
        effectiveRole,
        accessibleGroupIds,
        demoSwitcherEnabled: IS_DEMO_ROLE_SWITCHER_ENABLED,
        activeDemoFixture,
        selectDemoFixture,
        registerDemoCreatedGroup,
      }}
    >
      {children}
    </RbacContext.Provider>
  );
};

export function useRbac(): RbacContextValue {
  const ctx = useContext(RbacContext);
  if (!ctx) throw new Error('useRbac must be used within RbacProvider');
  return ctx;
}
