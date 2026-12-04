import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  serverTimestamp,
  CollectionReference,
  DocumentData,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import {
  handleFirestoreError,
  isFirestorePermissionDeniedError,
  OperationType,
} from '../lib/firestoreError';

export const COLLECTIONS = {
  USERS: 'users',
  ORGANIZATIONS: 'organizations',
  GROUPS: 'groups',
  INVITATIONS: 'invitations',
  NOTIFICATIONS: 'notifications',
  AUDIT_LOGS: 'auditLogs',
} as const;

export type GlobalRole = 'member' | 'master_creator';
export type KycStatus = 'pending' | 'verified' | 'blocked';

export interface FirestoreUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  phone: string;
  globalRole: GlobalRole;
  kycStatus: KycStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserProfileInitResult =
  | { status: 'synced'; profile: FirestoreUserProfile }
  | { status: 'permission_pending'; profile: null };

export interface FirestoreOrganizationRecord {
  id: string;
  name: string;
  ownerUid: string;
  status: 'active' | 'suspended';
  createdAt?: unknown;
}

export interface FirestoreGroupRecord {
  id: string;
  orgId?: string;
  code: string;
  inviteCode: string;
  name: string;
  maxMembers: number;
  durationMonths: number;
  currentCycle: number;
  status: 'draft' | 'active' | 'closed';
  createdAt?: unknown;
}

export interface FirestoreInvitationRecord {
  id: string;
  groupId: string;
  inviteCode: string;
  requestedByUid: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
}

export interface FirestoreNotificationRecord {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface FirestoreAuditLogRecord {
  id: string;
  actorUid: string;
  action: string;
  targetPath: string;
  createdAt?: unknown;
}

function getCollectionRef(name: string): CollectionReference<DocumentData> {
  return collection(db, name);
}

/**
 * Users repository.
 * Privilege boundary: client initialization ALWAYS assigns globalRole: 'member' and kycStatus: 'pending'.
 * Privileged roles (master_creator, main_admin, co_admin, manager_1, manager_2) cannot be self-assigned.
 */
export const usersRepository = {
  collectionRef: () => getCollectionRef(COLLECTIONS.USERS),

  async getByUid(uid: string): Promise<FirestoreUserProfile | null> {
    const path = `${COLLECTIONS.USERS}/${uid}`;
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.USERS, uid));
      if (!snap.exists()) return null;
      return snap.data() as FirestoreUserProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async initializeProfileIfMissing(user: User): Promise<UserProfileInitResult> {
    const path = `${COLLECTIONS.USERS}/${user.uid}`;
    const userRef = doc(db, COLLECTIONS.USERS, user.uid);

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        return {
          status: 'synced',
          profile: snap.data() as FirestoreUserProfile,
        };
      }
    } catch (error) {
      if (isFirestorePermissionDeniedError(error)) {
        return { status: 'permission_pending', profile: null };
      }
      handleFirestoreError(error, OperationType.GET, path);
    }

    const safeDisplayName = (user.displayName || user.email?.split('@')[0] || 'Commtee Member').slice(0, 120);
    const safeEmail = (user.email || '').slice(0, 254);
    const safePhoto = (user.photoURL || '').slice(0, 512);
    const safePhone = (user.phoneNumber || '').slice(0, 24);

    const newProfile: FirestoreUserProfile = {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      photoURL: safePhoto,
      phone: safePhone,
      globalRole: 'member', // Strictly locked to lowest privilege on client creation
      kycStatus: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfile);
      return { status: 'synced', profile: newProfile };
    } catch (error) {
      if (isFirestorePermissionDeniedError(error)) {
        return { status: 'permission_pending', profile: null };
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
};

export const organizationsRepository = {
  collectionRef: () => getCollectionRef(COLLECTIONS.ORGANIZATIONS),

  async listByOwner(ownerUid: string): Promise<FirestoreOrganizationRecord[]> {
    const path = COLLECTIONS.ORGANIZATIONS;
    try {
      const q = query(collection(db, path), where('ownerUid', '==', ownerUid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreOrganizationRecord, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
};

export const groupsRepository = {
  collectionRef: () => getCollectionRef(COLLECTIONS.GROUPS),

  async getById(groupId: string): Promise<FirestoreGroupRecord | null> {
    const path = `${COLLECTIONS.GROUPS}/${groupId}`;
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.GROUPS, groupId));
      if (!snap.exists()) return null;
      return { id: snap.id, ...(snap.data() as Omit<FirestoreGroupRecord, 'id'>) };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },
};

export const invitationsRepository = {
  collectionRef: () => getCollectionRef(COLLECTIONS.INVITATIONS),

  async listByRequester(uid: string): Promise<FirestoreInvitationRecord[]> {
    const path = COLLECTIONS.INVITATIONS;
    try {
      const q = query(collection(db, path), where('requestedByUid', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreInvitationRecord, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
};

export const notificationsRepository = {
  collectionRef: () => getCollectionRef(COLLECTIONS.NOTIFICATIONS),

  async listForRecipient(uid: string): Promise<FirestoreNotificationRecord[]> {
    const path = COLLECTIONS.NOTIFICATIONS;
    try {
      const q = query(collection(db, path), where('recipientUid', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreNotificationRecord, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
};

export const auditLogsRepository = {
  collectionRef: () => getCollectionRef(COLLECTIONS.AUDIT_LOGS),

  async listByActor(uid: string): Promise<FirestoreAuditLogRecord[]> {
    const path = COLLECTIONS.AUDIT_LOGS;
    try {
      const q = query(collection(db, path), where('actorUid', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreAuditLogRecord, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
};
