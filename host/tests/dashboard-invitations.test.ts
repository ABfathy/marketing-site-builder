import { describe, expect, it } from 'vitest'
import {
  acceptDashboardInvitation,
  InvitationAcceptanceError,
} from '../../cms/src/utils/dashboard-invitations'

type State = {
  invitation: {
    id: number
    tokenHash: string
    email: string
    role: string
    expiresAt: Date
    acceptedAt: Date | null
    acceptedBy: number | null
    organization: { documentId: string }
  }
  users: Array<Record<string, unknown> & { id: number; documentId: string; email?: unknown }>
  memberships: Array<Record<string, unknown>>
  audits: unknown[]
}

type QueryWhere = {
  id?: number
  tokenHash?: string
  email?: string
  acceptedAt?: null
  expiresAt?: { $gt: Date }
}

function cloneState(state: State): State {
  return structuredClone(state)
}

function invitationHarness() {
  let state: State = {
    invitation: {
      id: 1,
      tokenHash: 'valid-token-hash',
      email: 'new-editor@example.com',
      role: 'editor',
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      acceptedBy: null,
      organization: { documentId: 'organization-1' },
    },
    users: [],
    memberships: [],
    audits: [],
  }
  let transactionTail = Promise.resolve()
  let failMembership = false
  let failAudit = false

  const query = (uid: string) => {
    if (uid === 'api::invitation.invitation') {
      return {
        findOne: async ({ where }: { where: QueryWhere }) => {
          const invitation = state.invitation
          if (where.id !== undefined) return invitation.id === where.id ? invitation : null
          return invitation.tokenHash === where.tokenHash ? invitation : null
        },
        update: async ({ where, data }: { where: QueryWhere; data: Record<string, unknown> }) => {
          const invitation = state.invitation
          if (where.id !== undefined && where.id !== invitation.id) return null
          if (where.tokenHash !== undefined && where.tokenHash !== invitation.tokenHash) return null
          if (where.acceptedAt === null && invitation.acceptedAt !== null) return null
          if (where.expiresAt?.$gt && invitation.expiresAt <= where.expiresAt.$gt) return null
          Object.assign(invitation, data)
          return invitation
        },
      }
    }
    if (uid === 'plugin::users-permissions.user') {
      return {
        findOne: async ({ where }: { where: QueryWhere }) => state.users.find((user) => user.email === where.email) ?? null,
      }
    }
    if (uid === 'plugin::users-permissions.role') {
      return { findOne: async () => ({ id: 7, type: 'authenticated' }) }
    }
    throw new Error(`Unexpected query UID: ${uid}`)
  }

  const strapi = {
    db: {
      query,
      transaction: async (callback: () => Promise<unknown>) => {
        let release!: () => void
        const previous = transactionTail
        transactionTail = new Promise<void>((resolve) => { release = resolve })
        await previous
        const snapshot = cloneState(state)
        try {
          return await callback()
        } catch (error) {
          state = snapshot
          throw error
        } finally {
          release()
        }
      },
    },
    plugin: () => ({
      service: () => ({
        add: async (values: Record<string, unknown>) => {
          const user = { id: state.users.length + 1, documentId: `user-${state.users.length + 1}`, ...values }
          state.users.push(user)
          return user
        },
      }),
    }),
    documents: (uid: string) => ({
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (uid !== 'api::membership.membership') throw new Error(`Unexpected document UID: ${uid}`)
        if (failMembership) throw new Error('membership write failed')
        const membership = { id: state.memberships.length + 1, documentId: `membership-${state.memberships.length + 1}`, ...data }
        state.memberships.push(membership)
        return membership
      },
    }),
    sessionManager: () => ({
      generateRefreshToken: async () => ({ token: 'refresh-token' }),
      generateAccessToken: async () => ({ token: 'access-token' }),
    }),
  }

  const accept = () => acceptDashboardInvitation(strapi as never, {
    tokenHash: 'valid-token-hash',
    username: 'new-editor',
    password: 'StrongPass123!',
  }, async (event) => {
    if (failAudit) throw new Error('audit write failed')
    state.audits.push(event)
  })

  return {
    accept,
    get state() { return state },
    setFailMembership(value: boolean) { failMembership = value },
    setFailAudit(value: boolean) { failAudit = value },
  }
}

describe('dashboard invitation acceptance', () => {
  it('commits the user, membership, claim, session, and audit together', async () => {
    const harness = invitationHarness()
    const result = await harness.accept()

    expect(result).toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { email: 'new-editor@example.com' },
    })
    expect(harness.state.invitation.acceptedAt).toBeInstanceOf(Date)
    expect(harness.state.invitation.acceptedBy).toBe(1)
    expect(harness.state.users).toHaveLength(1)
    expect(harness.state.memberships).toHaveLength(1)
    expect(harness.state.audits).toHaveLength(1)
  })

  it('rolls back a partial account and allows a clean retry', async () => {
    const harness = invitationHarness()
    harness.setFailMembership(true)

    await expect(harness.accept()).rejects.toThrow('membership write failed')
    expect(harness.state.invitation.acceptedAt).toBeNull()
    expect(harness.state.users).toHaveLength(0)
    expect(harness.state.memberships).toHaveLength(0)

    harness.setFailMembership(false)
    await expect(harness.accept()).resolves.toMatchObject({ accessToken: 'access-token' })
  })

  it('rolls back when the final audit write fails', async () => {
    const harness = invitationHarness()
    harness.setFailAudit(true)

    await expect(harness.accept()).rejects.toThrow('audit write failed')
    expect(harness.state.invitation.acceptedAt).toBeNull()
    expect(harness.state.users).toHaveLength(0)
    expect(harness.state.memberships).toHaveLength(0)
  })

  it('allows only one concurrent request to consume the invitation', async () => {
    const harness = invitationHarness()
    const results = await Promise.allSettled([harness.accept(), harness.accept()])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.find((result) => result.status === 'rejected')
    expect(rejected).toMatchObject({
      reason: expect.any(InvitationAcceptanceError),
    })
    expect((rejected as PromiseRejectedResult).reason.reason).toBe('invalid-invitation')
    expect(harness.state.users).toHaveLength(1)
    expect(harness.state.memberships).toHaveLength(1)
  })
})
