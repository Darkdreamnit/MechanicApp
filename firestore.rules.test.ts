/**
 * Payload-First Security Test Suite for TorqueBay Firestore Rules.
 * Documents and verifies all 12 Dirty Dozen adversarial test cases against
 * @firebase/rules-unit-testing (or emulator test harness).
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Self-Role Escalation on User Profile Create',
    collection: 'users',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'users/user_a',
    payload: {
      uid: 'user_a',
      username: 'wrencher',
      photoUrl: '',
      bio: 'DIYer',
      reputationScore: 5000,
      guidesCount: 0,
      isVerifiedMechanic: true,
      isSuspended: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field Injection on Guide',
    collection: 'guides',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'guides/guide_shadow',
    payload: {
      id: 'guide_shadow',
      vehicleId: 'veh_1',
      problemId: 'prob_1',
      authorId: 'user_a',
      title: 'Valid title',
      ghostField: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Admin Email Spoof Attack',
    collection: 'users_private',
    operation: 'get',
    auth: { uid: 'spoof_uid', email: 'pommellskevin@gmail.com', email_verified: false },
    path: 'users_private/victim_uid',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Blanket Read Across Users',
    collection: 'users_private',
    operation: 'get',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'users_private/user_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unscoped Garage Cars List Query',
    collection: 'garage_cars',
    operation: 'list',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'garage_cars',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Author Self-Voting on Own Repair Guide',
    collection: 'guide_votes',
    operation: 'create',
    auth: { uid: 'author_1', email: 'author@example.com', email_verified: true },
    path: 'guide_votes/guide_1_author_1',
    payload: {
      id: 'guide_1_author_1',
      guideId: 'guide_1',
      voterId: 'author_1',
      stars: 5,
      helpful: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Non-Deterministic Vote ID Duplicate Bypass',
    collection: 'guide_votes',
    operation: 'create',
    auth: { uid: 'user_b', email: 'b@example.com', email_verified: true },
    path: 'guide_votes/custom_random_vote_id',
    payload: {
      id: 'custom_random_vote_id',
      guideId: 'guide_1',
      voterId: 'user_b',
      stars: 5,
      helpful: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Guide Pointing to Missing Problem',
    collection: 'guides',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'guides/orphan_guide',
    payload: {
      id: 'orphan_guide',
      vehicleId: 'veh_1',
      problemId: 'nonexistent_problem',
      authorId: 'user_a',
      title: 'Orphaned fix',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path Variable Poisoning & String Exhaustion',
    collection: 'problems',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'problems/bad$id',
    payload: {
      id: 'bad$id',
      vehicleId: 'veh_1',
      title: 'X'.repeat(500),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Author Reassignment & Backdated Timestamp on Update',
    collection: 'guides',
    operation: 'update',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'guides/guide_1',
    payload: {
      authorId: 'user_b',
      title: 'Hijacked guide',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Suspended User Comment Injection',
    collection: 'guide_comments',
    operation: 'create',
    auth: { uid: 'suspended_uid', email: 'susp@example.com', email_verified: true },
    path: 'guide_comments/comment_1',
    payload: {
      id: 'comment_1',
      guideId: 'guide_1',
      authorId: 'suspended_uid',
      body: 'Spam link',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Non-Admin Site Settings Takeover',
    collection: 'settings',
    operation: 'update',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    path: 'settings/site',
    payload: {
      announcement: 'Hacked banner',
      maintenanceNotice: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Moderator Attempting to Grant Admin or Moderator Role',
    collection: 'moderators',
    operation: 'create',
    auth: { uid: 'mod_1', email: 'mod@example.com', email_verified: true },
    path: 'moderators/user_b',
    payload: {
      uid: 'user_b',
      username: 'UserB',
      grantedBy: 'mod_1',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Moderator Attempting to Read Private User Email PII',
    collection: 'users_private',
    operation: 'list',
    auth: { uid: 'mod_1', email: 'mod@example.com', email_verified: true },
    path: 'users_private',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Moderator Attempting to Suspend an Admin or Edit Reputation',
    collection: 'users',
    operation: 'update',
    auth: { uid: 'mod_1', email: 'mod@example.com', email_verified: true },
    path: 'users/admin_uid',
    payload: {
      isSuspended: true,
      reputationScore: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
];
