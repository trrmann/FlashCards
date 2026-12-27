/**
 * Backup round-trip test (CODING_STANDARDS 0.7).
 * Proves that a full backup (data JSON + media ZIP) rebuilds every table after the database
 * is wiped, including the real recovery scenario: the admin account is re-created in the
 * empty database under a new user_id before the import. Runs only against the local scratch
 * database (local-db.sh); it refuses any other target because it drops the public schema.
 *
 * Format 4.0 (phase 3d): the identity part goes through the identity gateway, as the signed-in
 * admin, through the IAM service over HTTP (started in the test; LocalTestCase.startIam). The IAM data is
 * seeded through its API, except rows whose flows need a browser or the MFA key (stored through the IAM's
 * table models; those flows are tested in iam-service). Also: the two-step restore (a failed second step keeps the first,
 * and running it again completes it), a FlashCards-only backup for a non-platform admin, and
 * an older 3.1 file; a 2.0 file is refused (iam-service MIGRATION.md L7).
 */

import crypto from 'node:crypto';
import { DesignImport } from 'platform-master-data';
import { LocalTestCase } from './localTestCase.mjs';
import { IamTables } from 'platform-iam/db';
import { Totp } from 'platform-iam/mfa';
import { IdentityError } from '../identity/index.mjs';
import { entriesService } from '../auth/entriesService.mjs';
import { practiceService } from '../auth/practiceService.mjs';
import { BackupService } from '../auth/backupService.mjs';
import { mediaArchiveService } from '../auth/mediaArchiveService.mjs';
import { QuizRouter } from '../routes/quizRouter.mjs';
import { userSettingsService } from '../auth/userSettingsService.mjs';

/** A full backup (data JSON and media ZIP) rebuilds every table after the database is wiped, including re-creating the admin under a new user id. */
export class BackupRoundTripTest extends LocalTestCase {
  static PASSWORD = 'RoundTrip#2026-fixture-phrase';
  static PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  static AUDIO =
    'data:audio/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKCQAR3ZWJtQoeBAkKFgQIYU4BnAQAAAAAAAA==';
  /**
   * Columns of identity tables that hold a user id (iam-service IamBackupService.USER_REFERENCE_COLUMNS, which
   * applications cannot import; a column missing here makes the comparison fail, so drift shows).
   */
  static IAM_USER_REFERENCE_COLUMNS = [
    'user_id',
    'created_by',
    'updated_by',
    'primary_admin_id',
    'assignee_id',
    'automation_granted_by',
    'performed_by',
    'reviewed_by',
    'granted_by',
    'added_by',
    'actor_id',
    'impersonator_id',
    'target_user_id',
    'redeemed_by',
    'revoked_by',
  ];
  static USER_REFERENCE_COLUMNS = [
    ...new Set([...BackupService.userReferenceColumns, ...this.IAM_USER_REFERENCE_COLUMNS]),
  ];
  static IAM_PORT = 5095;
  static NATURAL_KEYS = {
    applications: ['app_id', 'app_key'],
    roles: ['role_id', 'role_name'],
    rights: ['right_id', 'right_key'],
  };
  /** Natural-key tables whose own id each install assigns afresh on restore (compared without it). */
  static INSTALL_ASSIGNED_IDS = { principal_rights: 'grant_id', domain: 'domain_id' };
  /**
   * Activity the round trip itself changes, compared without it: signing in to restore records a new sign-in time
   * (iam-service v0.7: users.last_sign_in_at).
   */
  static ACTIVITY_COLUMNS = { users: ['last_sign_in_at'] };
  static LEGACY_ONLY_TABLES = [
    'applications',
    'application_users',
    'organizations',
    'organization_members',
    'groups',
    'group_members',
    'group_roles',
    'token_policies',
    // MFA (iam-service v0.2): no backup from before format 3.0 can hold these.
    'user_mfa',
    'user_recovery_codes',
    'mfa_key_check',
    'mfa_admin_policies',
    // Service accounts (iam-service v0.3): newer than every pre-3.0 backup.
    'service_accounts',
    'principal_rights',
    'service_tokens',
    'domain_settings',
    // Sharing between organizations (iam-service v0.5).
    'organization_partners',
    // The domain row (iam-service v0.5): newer than every pre-3.0 backup.
    'domain',
    // Responsibilities (iam-service v0.7).
    'responsibilities',
    'responsibility_runs',
    'responsibility_bans',
    // Passkeys (iam-service v0.10).
    'user_passkeys',
    'passkey_applications',
    'passkey_grants',
    'organization_applications',
    // Phase 3e (iam-service v0.11).
    'audit_log',
    'invitations',
    'role_requests',
    'resource_grants',
    // Configurable impersonation (iam-service v0.12).
    'impersonation_delegations',
  ];
  /** Not backed up: FlashCards' sessions, and the IAM's transient tables (its own list, so new ones follow). */
  static TRANSIENT_TABLES = ['session', ...IamTables.TRANSIENT];

  /** The signed-in admin (or user) as the backup sees them: a request with a session. */
  async actor(username) {
    const req = { session: {} };
    const user = await this.identity.login(req, username, this.constructor.PASSWORD);
    req.session.userId = user.user_id;
    req.session.username = user.username;
    return req;
  }
  static UNSEEDED_TABLES = ['rights', 'role_rights', 'lessons', 'leitner_boxes', 'devices'];

  /** Register through the IAM API; the first account registered is the platform admin, as initial setup does. */
  async register(username, fullName, isPublic = false) {
    return (
      await this.iam.register({
        username,
        email: `${username}@example.test`,
        password: this.constructor.PASSWORD,
        full_name: fullName,
        is_public: isPublic,
      })
    ).user;
  }

  async createAdmin(username) {
    return this.register(username, 'Round Trip Admin');
  }

  /** A call to the IAM API as the holder of `token`. */
  api(token, method, apiPath, body = undefined) {
    return this.iam.call(method, apiPath, { token, body });
  }

  /** One of the IAM's table models (for rows whose flows this test cannot drive). */
  iamModel(table) {
    return IamTables.for(this.identityDatabase)
      .models()
      .find((m) => m.constructor.tableName === table);
  }

  /**
   * Seed synthetic data that touches every backed-up table that has a writer.
   */
  async seed() {
    const admin = await this.createAdmin('rt_admin');
    const alice = await this.register('rt_alice', 'Alice');
    const bob = await this.register('rt_bob', 'Bob', true);

    const textCard = await entriesService.createFlashcard(
      alice.user_id,
      'Capital of France?',
      'Paris',
      'L1',
      'Geo',
      'World'
    );
    const imageCard = await entriesService.createFlashcard(
      alice.user_id,
      'Which pixel?',
      'Red',
      'L1',
      'Geo',
      'World',
      {
        questionBlock: { form: 'image', media: this.constructor.PNG },
      }
    );
    const audioCard = await entriesService.createFlashcard(
      alice.user_id,
      '',
      'Hello',
      'L2',
      'Words',
      'World',
      {
        questionType: 'multiple_choice',
        questionBlock: { form: 'audio', media: this.constructor.AUDIO },
        options: [
          { text: 'Hello', isCorrect: true },
          { text: 'Goodbye', isCorrect: false },
        ],
      }
    );

    await entriesService.setFlashcardsVisibilityBatch(
      alice.user_id,
      [imageCard.flashcard_id],
      false
    );
    await entriesService.removePublicCard(bob.user_id, imageCard.flashcard_id);
    const share = await entriesService.shareFlashcard(
      textCard.flashcard_id,
      alice.user_id,
      bob.user_id
    );
    await entriesService.acceptShare(share.share_id, bob.user_id);

    await practiceService.initializeAllCardsForUser(bob.user_id);
    await practiceService.recordPracticeAttemptWithSession(
      bob.user_id,
      textCard.flashcard_id,
      true,
      null,
      new Date(),
      null
    );
    await practiceService.updateDifficultyScore(textCard.flashcard_id);

    const quiz = await this.database.query(QuizRouter.queries.insert_quiz, [
      bob.user_id,
      'Round trip quiz',
      null,
    ]);
    const quizId = quiz.rows[0].quiz_id;
    await this.database.query(QuizRouter.queries.insert_quiz_question, [
      quizId,
      textCard.flashcard_id,
      1,
    ]);
    await this.database.query(QuizRouter.queries.insert_quiz_result, [
      bob.user_id,
      quizId,
      100,
      1,
      1,
    ]);

    await userSettingsService.setStorageLimit(alice.user_id, 1048576);
    await userSettingsService.updateLastPageVisited(bob.user_id, '/practice');
    let adminToken = await this.iamToken('rt_admin');
    let aliceToken = await this.iamToken('rt_alice');
    // A right of FlashCards' own, granted to Alice by its admin (iam-service v0.4: principal_rights).
    await this.iam.registerRights([{ key: 'test.round_trip' }]);
    await this.iam.setPrincipalRight(adminToken, 'user', alice.user_id, 'test.round_trip', true);
    await this.backups.logImportExport(
      { session: { userId: admin.user_id } },
      'export',
      3,
      'success'
    );

    const { organization: org } = await this.api(adminToken, 'POST', '/organizations', {
      name: 'Round Trip Org',
      slug: 'round-trip-org',
      ownerUsername: 'rt_alice',
    });
    await this.api(aliceToken, 'POST', `/organizations/${org.org_id}/members`, {
      username: 'rt_bob',
    });
    // A partner organization (iam-service v0.5: organization_partners).
    const { organization: partner } = await this.api(adminToken, 'POST', '/organizations', {
      name: 'Round Trip Partner',
      slug: 'round-trip-partner',
      ownerUsername: 'rt_alice',
    });
    await this.api(aliceToken, 'PUT', `/organizations/${org.org_id}/partners/${partner.org_id}`);
    // The domain (iam-service v0.5): its row, primary admin and owning organization, as the IAM's start-up makes
    // them (a restart; its tokens end with it, so both sign in again).
    await this.restartIam();
    adminToken = await this.iamToken('rt_admin');
    aliceToken = await this.iamToken('rt_alice');
    // Responsibilities (iam-service v0.7): a weekly user audit, one run of it, and a ban on automating group audits.
    const { responsibility: audit } = await this.api(adminToken, 'POST', '/responsibilities', {
      type: 'user-audit',
      scopeType: 'domain',
      schedule: { kind: 'every', every: 1, unit: 'weeks' },
    });
    await this.api(adminToken, 'POST', `/responsibilities/${audit.responsibility_id}/run`);
    await this.api(adminToken, 'PUT', '/responsibilities/bans/group-audit');
    await this.seedPasskeys(admin, alice, org, aliceToken);
    await this.seedPhase3e(admin, alice, org);
    const { group } = await this.api(aliceToken, 'POST', `/organizations/${org.org_id}/groups`, {
      name: 'Study group',
      description: 'Round trip',
    });
    await this.api(aliceToken, 'POST', `/groups/${group.group_id}/members`, { username: 'rt_bob' });
    await this.api(adminToken, 'POST', `/groups/${group.group_id}/roles`, {
      appKey: 'flashcards',
      roleName: 'user',
    });

    // MFA (iam-service v0.2): Alice's enrolment rows, then the domain switch (recorded, back on: the default) and
    // FlashCards' application-admin MFA setting (iam-service v0.3).
    await this.seedMfa(alice);
    await this.iam.setMfaActive(adminToken, { active: true, password: this.constructor.PASSWORD });
    await this.iam.setMfaPolicy(adminToken, {
      scopeType: 'application',
      appKey: 'flashcards',
      required: true,
    });
    // Service accounts (iam-service v0.3): FlashCards' backup account, its four rights and a token.
    const backupId = await this.serviceAccount(
      adminToken,
      'flashcards',
      'backup',
      this.constructor.BACKUP_RIGHTS
    );
    await this.appToken(adminToken, backupId);
    // Token lifetime policies: references to an application, a group, and a user.
    for (const policy of [
      { scopeType: 'application', appKey: 'flashcards', accessTtlSeconds: 1800 },
      { scopeType: 'group', scopeId: group.group_id, refreshTtlSeconds: 604800 },
      { scopeType: 'user', scopeId: alice.user_id, accessTtlSeconds: 900 },
    ]) {
      await this.api(adminToken, 'PUT', '/token-policies', policy);
    }

    return { admin, cards: [textCard, imageCard, audioCard] };
  }

  async exportBoth(actor) {
    return {
      backup: await this.backups.exportBackup(actor),
      archive: await this.backups.exportMediaArchive(),
    };
  }

  /**
   * Every table that actually exists in the database (not the backup's own list),
   * minus transient ones, so a table missing from the backup cannot go unnoticed.
   */
  async databaseTables() {
    const tables = [];
    for (const db of [this.identityDatabase, this.database]) {
      tables.push(...(await db.listSchemaTables()));
    }
    return tables.filter((table) => !this.constructor.TRANSIENT_TABLES.includes(table));
  }

  /**
   * Read every row of every table straight from the database.
   */
  async snapshot() {
    const data = {};
    for (const table of await this.databaseTables()) {
      const db = IamTables.backupTables().includes(table) ? this.identityDatabase : this.database;
      const reader = new DesignImport({
        database: db,
        schema: db.constructor.SCHEMA,
        tables: [table],
      });
      data[table] = await reader.selectAll(table);
    }
    return { data };
  }

  /**
   * Map install-specific ids to stable values so two installs can be compared:
   * the merged admin's user_id, and role/right ids replaced by their names.
   */
  normalizedRows(snapshot, table, userIdMap) {
    const idToName = {};
    for (const [naturalTable, [idColumn, nameColumn]] of Object.entries(
      this.constructor.NATURAL_KEYS
    )) {
      idToName[idColumn] = new Map(
        (snapshot.data[naturalTable] || []).map((row) => [row[idColumn], row[nameColumn]])
      );
    }
    const ownId = this.constructor.INSTALL_ASSIGNED_IDS[table];
    const activity = this.constructor.ACTIVITY_COLUMNS[table] || [];
    return (snapshot.data[table] || [])
      .map((source) => {
        const row = { ...source };
        if (ownId) {
          delete row[ownId];
        }
        for (const column of activity) {
          delete row[column];
        }
        return row;
      })
      .map((source) => this.normalizeRow(source, idToName, userIdMap))
      .map((row) => JSON.stringify(row, Object.keys(row).sort()))
      .sort();
  }

  normalizeRow(source, idToName, userIdMap) {
    const row = { ...source };
    for (const column of this.constructor.USER_REFERENCE_COLUMNS) {
      if (row[column] && userIdMap.has(row[column])) {
        row[column] = userIdMap.get(row[column]);
      }
    }
    for (const [column, names] of Object.entries(idToName)) {
      if (row[column] !== undefined) {
        row[column] = names.get(row[column]) ?? row[column];
      }
    }
    return row;
  }

  compareSnapshots(expected, actual, userIdMap, label) {
    const tables = [
      ...new Set([...Object.keys(expected.data), ...Object.keys(actual.data)]),
    ].sort();
    for (const table of tables) {
      const before = this.normalizedRows(expected, table, userIdMap);
      const after = this.normalizedRows(actual, table, new Map());
      const missing = before.filter((row) => !after.includes(row)).length;
      const extra = after.filter((row) => !before.includes(row)).length;
      this.check(
        `${label}: ${table} (${before.length} row(s))`,
        missing === 0 && extra === 0,
        `${missing} missing, ${extra} unexpected`
      );
    }
  }

  compareArchives(expected, actual, label) {
    const before = mediaArchiveService.parseArchive(expected);
    const after = mediaArchiveService.parseArchive(actual);
    const identical =
      before.size === after.size &&
      [...before].every(([id, item]) => after.get(id)?.dataUrl === item.dataUrl);
    this.check(`${label}: media archive (${before.size} item(s)) byte-identical`, identical);
  }

  /** The gateway and backup service for this run: in-process, or the IAM service over HTTP. */
  /** The IAM service and the gateway and backup service through it. */
  async startIdentity() {
    await this.startIam();
    this.backups = new BackupService({ identity: this.identity });
  }

  async restartIam() {
    await this.stopIam();
    await this.startIdentity();
  }

  /** Wipe the database, re-create the admin under a new id, and sign them in. */
  async freshInstall(admin) {
    await this.resetDatabase();
    const recreated = await this.createAdmin('rt_admin');
    this.check('re-created admin has a new user_id', recreated.user_id !== admin.user_id);
    return { recreated, actor: await this.actor('rt_admin') };
  }

  async run() {
    this.assertLocalTarget();
    console.log('Backup round-trip test (local scratch database; identity over HTTP)\n');
    await this.startIdentity();
    try {
      await this.runChecks();
    } finally {
      await this.stopIam();
    }
    return this.summary();
  }

  /**
   * Random bytes as hex.
   * @param {number} bytes
   * @returns {string}
   */
  static random(bytes) {
    return crypto.randomBytes(bytes).toString('hex');
  }

  /**
   * Passkeys (iam-service v0.10): a domain grant, the organization's application list, and a cross-app passkey with
   * its applications. Stored through the IAM's own table models (a `Passkey` object, iam-service MIGRATION.md L31): a real passkey needs a browser ceremony (proven in
   * iam-service's test:passkeys-ui); the round trip only needs rows.
   */
  async seedPasskeys(admin, alice, org, aliceToken) {
    await this.iamModel('passkey_grants').insert(
      alice.user_id,
      'applications',
      null,
      admin.user_id
    );
    await this.api(aliceToken, 'PUT', `/organizations/${org.org_id}/applications/flashcards`);
    const apps = await this.iamModel('applications').byKeys(['flashcards', 'heros-companion']);
    const passkeys = this.iamModel('user_passkeys');
    const Passkey = passkeys.constructor.ENTITY;
    const passkey = await passkeys.insert(
      Passkey.create({
        userId: alice.user_id,
        credentialId: crypto.randomBytes(16).toString('base64url'),
        publicKey: crypto.randomBytes(32).toString('base64url'),
        counter: 3,
        transports: ['internal'],
        name: 'Round trip key',
        kind: 'applications',
        rpId: 'iam.example.test',
      })
    );
    await this.iamModel('passkey_applications').add(
      passkey.id,
      apps.map((app) => app.id)
    );
  }

  /**
   * Phase 3e (iam-service v0.11): an audit entry, an open invitation, a role request and a resource grant, stored
   * through the IAM's own table models (their flows are tested in iam-service: test:phase3e).
   */
  /**
   * Alice's MFA rows: an enabled secret, recovery codes and the key's fingerprint. Turning MFA on needs the service's
   * MFA key, and with one every domain admin's sign-in asks for a code, so the rows are stored through the IAM's table
   * models (the flow is tested in iam-service: test:mfa, and here in test:mfa).
   */
  async seedMfa(alice) {
    await this.iamModel('user_mfa').setPending(
      alice.user_id,
      BackupRoundTripTest.random(48),
      new Date(Date.now() + 10 * 60 * 1000)
    );
    await this.iamModel('user_mfa').enable(alice.user_id, Totp.stepAt());
    await this.iamModel('user_recovery_codes').replace(
      alice.user_id,
      Array.from({ length: 10 }, () => BackupRoundTripTest.random(32))
    );
    await this.iamModel('mfa_key_check').recordIfMissing(BackupRoundTripTest.random(32));
  }

  async seedPhase3e(admin, alice, org) {
    await this.iamModel('audit_log').insert({
      actorId: admin.user_id,
      appKey: 'flashcards',
      action: 'round-trip.seed',
      targetUserId: alice.user_id,
      details: { note: 'Round trip', list: [1, 2] },
    });
    await this.iamModel('invitations').insert({
      tokenHash: crypto.randomBytes(32).toString('hex'),
      appKey: 'flashcards',
      roleNames: ['user'],
      orgId: org.org_id,
      orgRole: 'member',
      note: 'Round trip',
      createdBy: admin.user_id,
      days: 7,
    });
    await this.iamModel('role_requests').insert(
      alice.user_id,
      'flashcards',
      ['admin'],
      'Round trip'
    );
    // Alice (the organization's owner) may impersonate its members, no reason needed (iam-service v0.12).
    await this.iamModel('impersonation_delegations').upsert({
      userId: alice.user_id,
      orgId: org.org_id,
      skipReason: true,
      grantedBy: admin.user_id,
    });
    await this.iamModel('resource_grants').upsert({
      appKey: 'flashcards',
      userId: alice.user_id,
      resourceType: 'deck',
      resourceId: '*',
      actions: ['read'],
      grantedBy: admin.user_id,
    });
  }

  async runChecks() {
    console.log('1. Fresh database + synthetic data');
    await this.resetDatabase();
    const { admin } = await this.seed();
    const backedUp = [...IamTables.backupTables(), ...BackupService.appTables];
    for (const table of await this.databaseTables()) {
      this.check(
        `backup covers table ${table}`,
        backedUp.includes(table),
        'table is not backed up'
      );
    }
    const before = await this.snapshot();
    for (const [table, rows] of Object.entries(before.data)) {
      if (this.constructor.UNSEEDED_TABLES.includes(table)) {
        continue;
      }
      this.check(`seeded ${table}`, rows.length > 0, 'no rows to prove the round trip with');
    }
    const original = await this.exportBoth(await this.actor('rt_admin'));
    this.check(
      'the backup is format 4.0 with an identity part and a FlashCards part',
      original.backup.version === '4.0' &&
        original.backup.identity?.data?.users?.length === 3 &&
        original.backup.flashcards?.data?.flashcards?.length === 3
    );

    console.log('\n2. Database wiped; admin re-created under a new id; backup imported');
    const { recreated, actor } = await this.freshInstall(admin);
    const result = await this.backups.importBackup(
      actor,
      structuredClone(original.backup),
      original.archive
    );
    this.check(
      'both steps ran (identity, then FlashCards)',
      result.steps.join(',') === 'identity,flashcards',
      result.steps.join(',')
    );
    const unexpected = result.warnings.filter((w) => !w.startsWith('Merged backup user'));
    this.check(
      'import warnings are only the expected user merge',
      unexpected.length === 0,
      unexpected.slice(0, 3).join(' | ')
    );
    const restored = await this.snapshot();
    const userIdMap = new Map([[admin.user_id, recreated.user_id]]);
    this.compareSnapshots(before, restored, userIdMap, 'restored');
    this.compareArchives(original.archive, await this.backups.exportMediaArchive(), 'restored');

    console.log('\n3. Same backup imported again (must change nothing)');
    await this.backups.importBackup(actor, structuredClone(original.backup), original.archive);
    this.compareSnapshots(restored, await this.snapshot(), new Map(), 'idempotent');

    console.log("\n4. A bad row in FlashCards' part: that step is rolled back");
    await this.checkAtomicImport(original, actor);

    console.log('\n5. Two steps: the second fails, then running it again completes it');
    await this.checkTwoStepRerun(original, actor);
    await this.checkMediaFailureAfterIdentity();
    await this.checkSuccessfulRestorePreparation();
    await this.checkExportMetadataAndHistory();

    console.log('\n6. Only platform admins back up and restore users');
    await this.checkPlatformAdminOnly(original);

    console.log('\n7. A format 3.1 file (one data set, as made before phase 3d) restores');
    await this.checkFormat31(original, admin);

    console.log('\n8. A format 2.0 backup (before applications) is refused');
    await this.checkLegacyRestore(original, admin);
  }

  /** The combined single data set of format 3.1 (what backups looked like before 4.0). */
  static toFormat31(backup) {
    return {
      version: '3.1',
      exportedAt: backup.exportedAt,
      data: {
        ...structuredClone(backup.identity.data),
        ...structuredClone(backup.flashcards.data),
      },
      mediaManifest: backup.flashcards.mediaManifest,
    };
  }

  async checkFormat31(original, admin) {
    const { recreated, actor } = await this.freshInstall(admin);
    const result = await this.backups.importBackup(
      actor,
      this.constructor.toFormat31(original.backup),
      original.archive
    );
    this.check(
      'a 3.1 file is split and both steps run',
      result.steps.join(',') === 'identity,flashcards'
    );
    const after = await this.snapshot();
    this.check(
      '3.1 restore: every card and user back',
      after.data.flashcards.length === original.backup.flashcards.data.flashcards.length &&
        after.data.users.length === original.backup.identity.data.users.length &&
        recreated.user_id !== admin.user_id
    );
  }

  /**
   * Turn a current backup into the shape of a format 2.0 backup (before
   * applications, app-scoped roles, organizations, and groups existed).
   */
  toLegacyBackup(backup) {
    const legacy = this.constructor.toFormat31(backup);
    legacy.version = '2.0';
    const platformRoles = new Set(
      legacy.data.roles.filter((role) => role.app_id === null).map((role) => role.role_id)
    );
    for (const table of this.constructor.LEGACY_ONLY_TABLES) {
      delete legacy.data[table];
    }
    legacy.data.roles = legacy.data.roles
      .filter((role) => !platformRoles.has(role.role_id))
      .map(({ app_id: _appId, ...role }) => role);
    legacy.data.user_roles = legacy.data.user_roles.filter(
      (row) => !platformRoles.has(row.role_id)
    );
    legacy.data.rights = legacy.data.rights.map(({ app_id: _appId, ...right }) => right);
    // Before format 3.1, FlashCards' per-user settings were columns of users.
    const settings = new Map(legacy.data.user_settings.map((row) => [row.user_id, row]));
    delete legacy.data.user_settings;
    for (const user of legacy.data.users) {
      const row = settings.get(user.user_id);
      user.last_page_visited = row?.last_page_visited ?? '/';
      user.storage_max_bytes = row?.storage_max_bytes ?? '26214400';
    }
    return legacy;
  }

  /** Format 2.0 is no longer restored (no kept backup needs it): 400, and nothing changes. */
  async checkLegacyRestore(original, admin) {
    const { actor } = await this.freshInstall(admin);
    const before = (await this.snapshot()).data.users.length;
    let status = null;
    try {
      await this.backups.importBackup(
        actor,
        this.toLegacyBackup(original.backup),
        original.archive
      );
    } catch (error) {
      status = error.status ?? error.statusCode;
    }
    this.check(
      'a 2.0 file is refused (400); nothing is restored',
      status === 400 && (await this.snapshot()).data.users.length === before,
      String(status)
    );
  }

  /** A FlashCards part with an option pointing at a card that doesn't exist. */
  static withBrokenOption(backup) {
    const broken = structuredClone(backup);
    const options = broken.flashcards.data.flashcard_options;
    options.push({
      ...options[0],
      option_id: '00000000-0000-4000-8000-000000000001',
      flashcard_id: '00000000-0000-4000-8000-000000000002',
    });
    return broken;
  }

  /**
   * FlashCards' part holds a valid change (a card's question) and a row that must fail: the
   * import is refused (422 naming the table) and that step's change is rolled back.
   */
  async checkAtomicImport(original, actor) {
    const beforeAttempt = await this.snapshot();
    const corrupt = this.constructor.withBrokenOption(original.backup);
    corrupt.flashcards.data.flashcards[0].question = 'Changed by a failed import';
    let rejection = null;
    try {
      await this.backups.importBackup(actor, corrupt, original.archive);
    } catch (error) {
      rejection = error;
    }
    this.check(
      'corrupt import was rejected (422, naming flashcard_options)',
      rejection?.status === 422 && /flashcard_options/.test(rejection.message),
      rejection ? `${rejection.status} ${rejection.message}` : 'import succeeded'
    );
    this.compareSnapshots(beforeAttempt, await this.snapshot(), new Map(), 'rolled back');
  }

  /**
   * The identity part changes a user's name and FlashCards' part fails: step 1 stays applied
   * (owner decision), the message says to run it again, and running the fixed file completes it.
   */
  async checkTwoStepRerun(original, actor) {
    const renamed = structuredClone(original.backup);
    const alice = renamed.identity.data.users.find((user) => user.username === 'rt_alice');
    alice.full_name = 'Alice (restored)';
    let rejection = null;
    try {
      await this.backups.importBackup(
        actor,
        this.constructor.withBrokenOption(renamed),
        original.archive
      );
    } catch (error) {
      rejection = error;
    }

    const users = (await this.snapshot()).data.users;
    this.check(
      'step 2 failed, step 1 stayed applied, and the message says to run it again',
      rejection?.status === 422 &&
        /run the restore again/.test(rejection.message) &&
        users.find((user) => user.username === 'rt_alice')?.full_name === 'Alice (restored)',
      rejection?.message
    );
    const rerun = await this.backups.importBackup(actor, renamed, original.archive);
    this.check('running the fixed file again completes both steps', rerun.steps.length === 2);

    const identity = this.backups.identity;
    const importIdentity = identity.importIdentity;
    identity.importIdentity = async (...args) => ({
      ...(await importIdentity.apply(identity, args)),
      revoked_service_tokens: 1,
    });
    try {
      let revokedRejection = null;
      try {
        await this.backups.importBackup(
          actor,
          this.constructor.withBrokenOption(renamed),
          original.archive
        );
      } catch (error) {
        revokedRejection = error;
      }
      this.check(
        'a failed second step advises reissuing a revoked restore token',
        revokedRejection?.status === 422 &&
          /issue a new token before retrying/.test(revokedRejection.message)
      );
    } finally {
      identity.importIdentity = importIdentity;
    }
    await this.backups.importBackup(actor, structuredClone(original.backup), original.archive);
  }

  async checkMediaFailureAfterIdentity() {
    let imported = false;
    const service = new BackupService({
      identity: {
        importIdentity: async () => {
          imported = true;
          return { imported: {}, warnings: [], user_id_map: {}, revoked_service_tokens: 1 };
        },
      },
    });
    const backup = { version: '4.0', identity: { data: {} }, flashcards: { data: {} } };
    let failure;
    try {
      await service.importBackup({}, backup, Buffer.from('not a zip'));
    } catch (error) {
      failure = error;
    }
    this.check(
      'bad media after identity import reports the failure and possible token revocation',
      imported &&
        /zip/i.test(failure?.message || '') &&
        /zip/i.test(failure?.cause?.message || '') &&
        /users were restored/i.test(failure?.message || '') &&
        /token may have been revoked/i.test(failure?.message || '')
    );

    delete backup.identity;
    let noIdentityFailure;
    try {
      await service.importBackup({}, backup, Buffer.from('not a zip'));
    } catch (error) {
      noIdentityFailure = error;
    }
    this.check(
      'bad media without identity does not claim that users were restored',
      /zip/i.test(noIdentityFailure?.message || '') &&
        !/users were restored|token may have been revoked/i.test(noIdentityFailure?.message || '')
    );

    backup.identity = { data: {} };
    service.identity.importIdentity = async () => ({
      imported: {},
      warnings: [],
      user_id_map: {},
      revoked_service_tokens: 0,
    });
    const original = new IdentityError(403, 'Media access denied');
    service.resolveMedia = async () => {
      throw original;
    };
    let accessFailure;
    try {
      await service.importBackup({}, backup);
    } catch (error) {
      accessFailure = error;
    }
    this.check(
      'other step-two errors retain their status and cause without an unsupported revocation warning',
      accessFailure?.status === 403 &&
        accessFailure.cause === original &&
        /users were restored/i.test(accessFailure.message) &&
        !/token may have been revoked/i.test(accessFailure.message)
    );

    service.resolveMedia = async () => {};
    service.database = {
      withTransaction: async () => {
        throw new Error('Import aborted: invalid row');
      },
    };
    let rowFailure;
    try {
      await service.importBackup({}, backup);
    } catch (error) {
      rowFailure = error;
    }
    this.check(
      'failed table imports still report rollback and a 422 status',
      rowFailure?.status === 422 &&
        /data was not changed/i.test(rowFailure.message) &&
        /users were restored/i.test(rowFailure.message)
    );
  }

  async checkSuccessfulRestorePreparation() {
    const calls = [];
    const service = new BackupService({
      identity: {
        importIdentity: async () => {
          calls.push('identity');
          return {
            imported: { users: 1 },
            warnings: [],
            user_id_map: { old: 'new' },
            revoked_service_tokens: 0,
          };
        },
      },
    });
    service.database = {
      withTransaction: async (run) => {
        calls.push('transaction');
        return run({});
      },
    };
    service.resolveMedia = async () => calls.push('media');
    let restoredUser;
    service.tables.importTables = async (_client, data, result) => {
      restoredUser = data.flashcards[0].user_id;
      result.imported.flashcards = 1;
    };
    const backup = {
      version: '4.0',
      identity: { data: {} },
      flashcards: { data: { flashcards: [{ user_id: 'old' }] } },
    };
    const result = await service.importBackup({}, backup);
    this.check(
      'successful restore still orders preparation and maps user ids before importing',
      calls.join(',') === 'identity,media,transaction' &&
        restoredUser === 'new' &&
        backup.flashcards.data.flashcards[0].user_id === 'old' &&
        result.steps.join(',') === 'identity,flashcards' &&
        result.imported.users === 1 &&
        result.imported.flashcards === 1
    );
  }

  async checkExportMetadataAndHistory() {
    let includeIdentity = false;
    const service = new BackupService({
      identity: {
        mayBackUpIdentity: async () => includeIdentity,
        exportIdentity: async () => ({ data: { users: [{}] } }),
      },
    });
    service.tables.exportTables = async () => ({ schema: 'flashcards', data: {} });
    const withoutIdentity = await service.exportBackup({});
    includeIdentity = true;
    const withIdentity = await service.exportBackup({});
    this.check(
      'backup metadata explains omitted identity only when it is omitted',
      !withoutIdentity.metadata.identityIncluded &&
        Boolean(withoutIdentity.metadata.identityOmitted) &&
        withIdentity.metadata.identityIncluded &&
        !Object.hasOwn(withIdentity.metadata, 'identityOmitted')
    );

    const queries = [];
    service.database = {
      query: async (sql, params) => {
        queries.push([sql, params]);
        return { rows: [] };
      },
    };
    await service.getImportExportHistory('user-1', 3);
    await service.getImportExportHistory(null, 5);
    this.check(
      'import/export history retains its user-specific and global query parameters',
      queries[0][0] === BackupService.queries.select_import_export_history_for_user &&
        queries[0][1].join(',') === 'user-1,3' &&
        queries[1][0] === BackupService.queries.select_import_export_history &&
        queries[1][1].join(',') === '5'
    );
  }

  /** A non-platform admin's backup has no identity part, and restoring users is refused. */
  async checkPlatformAdminOnly(original) {
    const bob = await this.actor('rt_bob');
    const own = await this.backups.exportBackup(bob);
    this.check(
      "a non-platform admin's backup has FlashCards' part only",
      own.identity === null &&
        own.metadata.identityIncluded === false &&
        own.flashcards.data.flashcards.length > 0
    );
    let refused = null;
    try {
      await this.backups.importBackup(bob, structuredClone(original.backup), original.archive);
    } catch (error) {
      refused = error;
    }
    this.check(
      'restoring users needs a platform admin (403)',
      refused?.status === 403,
      refused?.message
    );
  }
}

export const backupRoundTripTest = new BackupRoundTripTest();
export default backupRoundTripTest;
