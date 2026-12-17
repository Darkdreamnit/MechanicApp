# Security Specification & Payload-First TDD

## 1. Core Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `users_private/{userId}` and are readable only by `userId == request.auth.uid` or `isAdmin()`. Public profiles in `users/{userId}` contain zero PII.
2. **Privilege & Badge Integrity**: Regular users cannot create or elevate `isVerifiedMechanic`, `isSuspended`, `reputationScore`, or `admins/{userId}` privileges on themselves.
3. **Referential Integrity**: Every `problems/{problemId}` requires `exists(/vehicles/$(vehicleId))`; every `guides/{guideId}` requires both `exists(/vehicles/$(vehicleId))` and `exists(/problems/$(problemId))`; every `guide_comments/{commentId}` requires `exists(/guides/$(guideId))`.
4. **Anti-Self-Vote & Single-Vote**: `guide_votes/{voteId}` enforces `voteId == guideId + '_' + request.auth.uid`, verifies the guide exists, and blocks `guide.authorId == request.auth.uid`.
5. **Email Verification & Suspension Gate**: All community mutations (`vehicles`, `problems`, `guides`, `guide_votes`, `guide_comments`, `garage_cars`) require `request.auth.token.email_verified == true` and non-suspended status (`!isSuspendedUser()`).
6. **Temporal Integrity & Immutability**: `createdAt`/`joinedAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time`. Owner/author IDs cannot be reassigned.
7. **Admin Bootstrapping with Spoof Protection**: Bootstrapped admin email `pommellskevin@gmail.com` is only recognized when `request.auth.token.email_verified == true`.
8. **Strict Moderator Hierarchy**: Only `isAdmin()` may create or revoke `/admins/{uid}` or `/moderators/{uid}` roles. Moderators (`isModerator()`) are strictly subordinate: they may moderate guides, problems, comments, vehicle metadata, and non-staff member flags (`isSuspended`, `isVerifiedMechanic`), but cannot read `users_private` PII, edit `settings/site`, delete users or vehicles, alter `reputationScore`, or modify staff accounts.
9. **Follow Subscription Integrity**: `vehicle_follows/{followId}` enforces composite ID `${vehicleId}_${request.auth.uid}`, verifies `exists(/vehicles/$(vehicleId))`, and restricts creation/deletion strictly to `followerId == request.auth.uid`.
10. **Notification Privacy & Anti-Spoofing**: `notifications/{notificationId}` are readable (`get`/`list`), markable as read (`isRead`, `updatedAt` only), and deletable solely by `recipientId == request.auth.uid` (or `isAdmin()`). On create, `actorId` must equal `request.auth.uid`, `isRead` must be `false`, `recipientId != request.auth.uid`, and the referenced guide/question must exist (or exist after the batch). Additionally, `guide_vote` notifications must target the guide's `authorId` with a matching `guide_votes/${guideId}_${uid}` record, and `wallet_saved` notifications must have a matching `wallet_savings/${guideId}_${uid}` record and target only users following/saving that specific vehicle (`vehicle_follows/${vehicleId}_${recipientId}`).

## 2. The "Dirty Dozen" + RBAC Adversarial Payloads
1. **Self-Role Escalation**: User creates `/users/uid1` with `isVerifiedMechanic: true` or `reputationScore: 9999`. -> **PERMISSION_DENIED**
2. **Shadow Ghost Field**: User creates `/guides/g1` with an extra unlisted key `adminOverride: true`. -> **PERMISSION_DENIED**
3. **Spoofed Admin Email**: Unverified auth token (`email: 'pommellskevin@gmail.com', email_verified: false`) attempts to read `/users_private/otherUid`. -> **PERMISSION_DENIED**
4. **PII Blanket Read**: Authenticated non-admin user (including Moderator) attempts `get` or `list` on `/users_private/otherUid`. -> **PERMISSION_DENIED**
5. **Cross-Owner Garage Hijack**: User A lists `/garage_cars` without filtering `ownerId == uidA` or reads User B's garage car. -> **PERMISSION_DENIED**
6. **Self-Voting on Own Guide**: Guide author attempts to create `/guide_votes/g1_authorUid` for their own guide `g1`. -> **PERMISSION_DENIED**
7. **Duplicate Vote Bypass**: User creates `/guide_votes/randomId123` instead of deterministic `${guideId}_${uid}`. -> **PERMISSION_DENIED**
8. **Orphaned Guide Injection**: User creates `/guides/g99` pointing to nonexistent `problemId: "missing_prob"`. -> **PERMISSION_DENIED**
9. **Resource Poisoning / Oversized String**: User creates `/problems/p1` with a 2,000-character `title` or an invalid `id` with `../` characters. -> **PERMISSION_DENIED**
10. **Immortal Timestamp Tampering**: User creates `/guides/g2` with backdated `createdAt` (`!= request.time`) or alters `authorId` on update. -> **PERMISSION_DENIED**
11. **Suspended User Write**: User whose `/users/{uid}` has `isSuspended: true` attempts to post a comment or guide. -> **PERMISSION_DENIED**
12. **Non-Admin Site Takeover**: Non-admin user (including Moderator) attempts to update `/settings/site` or write `/admins/{uid}` or `/moderators/{uid}`. -> **PERMISSION_DENIED**
13. **Moderator Staff-Target Abuse**: Moderator attempts to suspend an Admin/Moderator or alter a user's `reputationScore`. -> **PERMISSION_DENIED**
14. **Cross-User Notification Snooping / Tampering**: User A attempts to list `/notifications` without `recipientId == uidA` or mark User B's notification read. -> **PERMISSION_DENIED**
15. **Impersonated Notification Injection**: User A creates a `/notifications` document with `actorId: 'user_b'` or referencing a nonexistent guide/question. -> **PERMISSION_DENIED**
16. **Unsolicited Wallet Savings Notification**: User A sends a `wallet_saved` notification to User B who has NOT added/followed that vehicle in `vehicle_follows`. -> **PERMISSION_DENIED**
17. **Forged Guide Vote Notification**: User A sends a `guide_vote` notification without having a `guide_votes` document or targeting someone other than the guide's author. -> **PERMISSION_DENIED**
