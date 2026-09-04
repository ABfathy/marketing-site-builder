import type { Core } from '@strapi/strapi';

const INVITATION_UID = 'api::invitation.invitation';
const MEMBERSHIP_UID = 'api::membership.membership';
const USER_UID = 'plugin::users-permissions.user';
const ROLE_UID = 'plugin::users-permissions.role';

export type InvitationAcceptanceFailure = 'invalid-invitation' | 'existing-account';

export class InvitationAcceptanceError extends Error {
  readonly reason: InvitationAcceptanceFailure;

  constructor(reason: InvitationAcceptanceFailure, message: string) {
    super(message);
    this.name = 'InvitationAcceptanceError';
    this.reason = reason;
  }
}

type InvitationAudit = (input: {
  actor: number;
  organizationDocumentId: string;
  membershipDocumentId: string;
  email: string;
  role: string;
}) => Promise<void>;

type AcceptInvitationInput = {
  tokenHash: string;
  password: string;
  username?: string;
};

export type AcceptedInvitation = {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    documentId?: string;
    username: string;
    email: string;
  };
};

/**
 * Consume an invitation and create its user, membership, session, and audit
 * record as one database transaction. Strapi propagates the active transaction
 * through Query Engine and Document Service calls, including plugin models.
 */
export async function acceptDashboardInvitation(
  strapi: Core.Strapi,
  input: AcceptInvitationInput,
  writeAudit: InvitationAudit,
): Promise<AcceptedInvitation> {
  return strapi.db.transaction(async () => {
    const now = new Date();
    // The conditional update is the one-time claim. A concurrent request can
    // only move acceptedAt from NULL once. Making this the transaction's first
    // database operation also avoids a SQLite read-to-write upgrade race.
    const claimed = await strapi.db.query(INVITATION_UID).update({
      where: {
        tokenHash: input.tokenHash,
        status: { $in: ['pending', 'sent'] },
        acceptedAt: null,
        invalidatedAt: null,
        expiresAt: { $gt: now },
      },
      data: { acceptedAt: now },
    });
    if (!claimed) {
      throw new InvitationAcceptanceError(
        'invalid-invitation',
        'This invitation is invalid or has expired.',
      );
    }
    const invitation: any = await strapi.db.query(INVITATION_UID).findOne({
      where: { id: claimed.id },
      populate: { organization: true },
    });
    if (!invitation?.organization?.documentId) {
      throw new Error('The claimed invitation is missing its organization.');
    }

    const existingUser = await strapi.db.query(USER_UID).findOne({
      where: { email: invitation.email },
    });
    if (existingUser) {
      throw new InvitationAcceptanceError(
        'existing-account',
        'An account already exists for this email. Sign in before accepting the invitation.',
      );
    }

    const authenticatedRole: any = await strapi.db.query(ROLE_UID).findOne({
      where: { type: 'authenticated' },
    });
    if (!authenticatedRole) throw new Error('The authenticated user role is not configured.');

    const username = input.username?.trim() || String(invitation.email).split('@')[0];
    const user: any = await strapi.plugin('users-permissions').service('user').add({
      username,
      email: invitation.email,
      password: input.password,
      provider: 'local',
      confirmed: true,
      role: authenticatedRole.id,
    });
    const membership: any = await strapi.documents(MEMBERSHIP_UID).create({
      data: {
        user: user.id,
        organization: invitation.organization.documentId,
        role: invitation.role,
        status: 'active',
      } as any,
    });
    await strapi.db.query(INVITATION_UID).update({
      where: { id: invitation.id, acceptedAt: { $notNull: true }, status: { $in: ['pending', 'sent'] } },
      data: { acceptedBy: user.id, status: 'accepted', activeKey: null },
    });

    const refresh = await strapi
      .sessionManager('users-permissions')
      .generateRefreshToken(String(user.id), undefined, { type: 'refresh' });
    const access = await strapi
      .sessionManager('users-permissions')
      .generateAccessToken(refresh.token);
    if ('error' in access) throw new Error('Unable to create a session.');

    await writeAudit({
      actor: user.id,
      organizationDocumentId: invitation.organization.documentId,
      membershipDocumentId: membership.documentId,
      email: invitation.email,
      role: invitation.role,
    });

    return {
      accessToken: access.token,
      refreshToken: refresh.token,
      user: {
        id: user.id,
        documentId: user.documentId,
        username: user.username,
        email: user.email,
      },
    };
  });
}
