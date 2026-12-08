import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import type { AppUser, UserRole } from '../types/domain';

export type DepartmentPortalKey = 'admin' | 'management' | 'employee';

export const DEFAULT_COMPANY_ID = 'comp-shree-industries';
const BOOTSTRAPPED_ADMIN_EMAIL = 'hendredhruv@gmail.com';

export function departmentToExpectedRole(department: DepartmentPortalKey): UserRole {
  if (department === 'admin') return 'ceo';
  if (department === 'management') return 'manager';
  return 'employee';
}

export function roleToDepartmentKey(role: UserRole): DepartmentPortalKey {
  if (role === 'ceo') return 'admin';
  if (role === 'manager') return 'management';
  return 'employee';
}

export function roleToDepartmentLabel(role: UserRole): string {
  if (role === 'ceo') return 'Admin Department';
  if (role === 'manager') return 'Management Department';
  return 'Workers & Employees';
}

export function permissionsForRole(role: UserRole): string[] {
  if (role === 'ceo') {
    return ['all:read', 'all:write', 'salary:approve', 'forecast:run', 'users:manage'];
  }
  if (role === 'manager') {
    return ['department:read', 'department:write', 'grievance:respond', 'recovery:update'];
  }
  return ['self:salary:read', 'announcements:read', 'grievance:create'];
}

interface FirestoreUserDoc {
  uid: string;
  companyId: string;
  email: string;
  displayName: string;
  title: string;
  role: UserRole;
  departmentId?: string;
  employeeId?: string;
  isActive: boolean;
}

function mapDocToAppUser(data: FirestoreUserDoc): AppUser {
  return {
    uid: data.uid,
    companyId: data.companyId || DEFAULT_COMPANY_ID,
    email: data.email,
    displayName: data.displayName,
    title: data.title,
    role: data.role,
    departmentId: data.departmentId,
    employeeId: data.employeeId,
    permissions: permissionsForRole(data.role),
    isActive: data.isActive,
  };
}

export async function fetchFirestoreUserProfile(uid: string): Promise<AppUser | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as FirestoreUserDoc;
    return mapDocToAppUser(data);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchOrBootstrapFirestoreUser(fbUser: FirebaseUser): Promise<AppUser> {
  const existing = await fetchFirestoreUserProfile(fbUser.uid);
  if (existing) return existing;

  const isBootstrappedAdmin = Boolean(
    fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );

  const assignedRole: UserRole = isBootstrappedAdmin ? 'ceo' : 'employee';
  const safeDisplayName = (
    fbUser.displayName ||
    fbUser.email?.split('@')[0] ||
    'VITALWAGE User'
  )
    .trim()
    .slice(0, 120);

  const payload: Record<string, unknown> = {
    uid: fbUser.uid,
    companyId: DEFAULT_COMPANY_ID,
    email: (fbUser.email || 'user@vitalwage.local').slice(0, 254),
    displayName: safeDisplayName || 'VITALWAGE User',
    title: isBootstrappedAdmin ? 'Executive Administrator (CEO)' : 'Manufacturing Associate',
    role: assignedRole,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (assignedRole === 'employee') {
    payload.departmentId = 'dept-production';
    payload.employeeId = 'emp-01';
  }

  const path = `users/${fbUser.uid}`;
  try {
    await setDoc(doc(db, 'users', fbUser.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return mapDocToAppUser({
    uid: fbUser.uid,
    companyId: DEFAULT_COMPANY_ID,
    email: String(payload.email),
    displayName: String(payload.displayName),
    title: String(payload.title),
    role: assignedRole,
    departmentId: typeof payload.departmentId === 'string' ? payload.departmentId : undefined,
    employeeId: typeof payload.employeeId === 'string' ? payload.employeeId : undefined,
    isActive: true,
  });
}

export async function recordFirebaseAuditEvent(
  actor: AppUser,
  action: string,
  summary: string
): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `companies/${actor.companyId}/auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'companies', actor.companyId, 'auditLogs', logId), {
      companyId: actor.companyId,
      actorUid: actor.uid,
      actorRole: actor.role,
      action: action.slice(0, 80),
      summary: summary.slice(0, 500),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    // Log structured context without blocking sign-in flow if company record isn't initialized yet
    console.warn(`Audit log write skipped at ${path}:`, error);
  }
}

export async function listCompanyFirestoreUsers(companyId: string): Promise<AppUser[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('companyId', '==', companyId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToAppUser(d.data() as FirestoreUserDoc));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateFirestoreUserRole(
  targetUid: string,
  updates: {
    role: UserRole;
    title: string;
    departmentId?: string;
    employeeId?: string;
    isActive: boolean;
  }
): Promise<void> {
  const path = `users/${targetUid}`;
  const patch: Record<string, unknown> = {
    role: updates.role,
    title: updates.title.trim().slice(0, 120) || roleToDepartmentLabel(updates.role),
    isActive: updates.isActive,
    updatedAt: serverTimestamp(),
  };

  if (updates.departmentId) {
    patch.departmentId = updates.departmentId;
  }
  if (updates.employeeId) {
    patch.employeeId = updates.employeeId;
  }

  try {
    await updateDoc(doc(db, 'users', targetUid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
