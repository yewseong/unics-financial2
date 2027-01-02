import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Inputs } from './engine.ts';
import type { AssumptionsMetadataMap } from './types.ts';

// Accounts and scenarios shared by the UNICSMED team. Firebase loads in the background, so the simulator works without it.
// Who can see the scenarios is decided by firestore.rules, not by this file
export type TeamStatus =
  | 'loading'
  | 'off' // Firebase is not set up or cannot be reached
  | 'out' // not signed in
  | 'unverified' // signed up, email not confirmed yet
  | 'new' // nobody has started the team
  | 'waiting' // signed in, but the owner has not added this email
  | 'member';
export interface TeamScenario {
  id: string; name: string; note: string; by: string; uid: string; when: number; inputs: Inputs; metadata?: AssumptionsMetadataMap;
}
type NewScenario = Pick<TeamScenario, 'name' | 'note' | 'inputs' | 'metadata'>;

const load = async () => {
  const [own, auth, store] = await Promise.all([import('./lib/firebase.ts'), import('firebase/auth'), import('firebase/firestore')]);
  return { auth: own.auth, db: own.db, a: auth, f: store };
};
let loading: ReturnType<typeof load> | null = null;
const firebase = () => (loading ??= load());

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email or password is not right.',
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/weak-password': 'Use a password of at least 8 characters.',
  'auth/password-does-not-meet-requirements': 'Use a longer password with letters and numbers.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/operation-not-allowed': 'Sign-up by email is not switched on yet. Use Google instead.',
  'auth/unauthorized-domain': 'This web address is not allowed to sign in yet. Add it in the Firebase console, under Authentication, Settings, Authorized domains.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, then try again.',
  'auth/network-request-failed': 'No connection. Check your internet, then try again.',
  'permission-denied': 'You do not have access to do that.',
  'resource-exhausted': 'The database has reached its daily limit. Try again tomorrow.',
};
export const explain = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  return MESSAGES[code] ?? 'Something went wrong. Please try again.';
};

export function useTeam() {
  const [status, setStatus] = useState<TeamStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [owner, setOwner] = useState('');
  const [emails, setEmails] = useState<string[]>([]);
  const [scenarios, setScenarios] = useState<TeamScenario[]>([]);
  const stop = useRef<() => void>(() => {});

  const close = () => { stop.current(); stop.current = () => {}; setScenarios([]); setEmails([]); setOwner(''); };

  // Work out what this person can see, then keep it up to date
  const follow = async (u: User | null) => {
    close();
    setUser(u);
    if (!u) return setStatus('out');
    if (!u.emailVerified) return setStatus('unverified');
    const { db, f } = await firebase();
    const team = f.doc(db, 'team', 'main');
    try {
      if (!(await f.getDoc(team)).exists()) return setStatus('new');
    } catch (e) {
      return setStatus((e as { code?: string }).code === 'permission-denied' ? 'waiting' : 'off');
    }
    const lost = () => { close(); setStatus('waiting'); };
    const a = f.onSnapshot(team, (d) => { setOwner(d.data()?.owner ?? ''); setEmails(d.data()?.emails ?? []); setStatus('member'); }, lost);
    const b = f.onSnapshot(f.query(f.collection(db, 'scenarios'), f.orderBy('when', 'desc'), f.limit(100)), (all) => {
      setScenarios(all.docs.map((d) => {
        const x = d.data({ serverTimestamps: 'estimate' });
        return { ...x, id: d.id, when: x.when.toMillis() } as TeamScenario;
      }));
    }, lost);
    stop.current = () => { a(); b(); };
  };

  useEffect(() => {
    let off = () => {}, gone = false;
    firebase().then(({ auth, a }) => {
      if (!gone) off = a.onAuthStateChanged(auth, follow);
    }).catch(() => setStatus('off'));
    return () => { gone = true; off(); stop.current(); };
  }, []);

  return {
    status, user, owner, emails, scenarios,
    isOwner: status === 'member' && user?.email?.toLowerCase() === owner,
    google: async () => { const { auth, a } = await firebase(); await a.signInWithPopup(auth, new a.GoogleAuthProvider()); },
    signIn: async (email: string, password: string) => { const { auth, a } = await firebase(); await a.signInWithEmailAndPassword(auth, email, password); },
    signUp: async (name: string, email: string, password: string) => {
      const { auth, a } = await firebase();
      const made = await a.createUserWithEmailAndPassword(auth, email, password);
      await a.updateProfile(made.user, { displayName: name });
      await a.sendEmailVerification(made.user);
    },
    resend: async () => { const { auth, a } = await firebase(); if (auth.currentUser) await a.sendEmailVerification(auth.currentUser); },
    reset: async (email: string) => { const { auth, a } = await firebase(); await a.sendPasswordResetEmail(auth, email); },
    signOut: async () => { const { auth, a } = await firebase(); await a.signOut(auth); },
    // After confirming an email, or after the owner adds this person. Gives false if nothing has changed
    check: async () => {
      const { auth } = await firebase();
      if (!auth.currentUser) return;
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      await follow(auth.currentUser);
    },
    start: async () => {
      const { auth, db, f } = await firebase();
      const me = auth.currentUser!.email!.toLowerCase();
      await f.setDoc(f.doc(db, 'team', 'main'), { owner: me, emails: [me] });
      await follow(auth.currentUser);
    },
    setEmails: async (next: string[]) => { const { db, f } = await firebase(); await f.updateDoc(f.doc(db, 'team', 'main'), { emails: next }); },
    save: async (s: NewScenario) => {
      const { auth, db, f } = await firebase(), me = auth.currentUser!;
      await f.addDoc(f.collection(db, 'scenarios'), {
        name: s.name, note: s.note, inputs: s.inputs, metadata: s.metadata ?? {}, by: me.displayName || me.email, uid: me.uid, when: f.serverTimestamp(),
      });
    },
    remove: async (id: string) => { const { db, f } = await firebase(); await f.deleteDoc(f.doc(db, 'scenarios', id)); },
  };
}
export type Team = ReturnType<typeof useTeam>;
