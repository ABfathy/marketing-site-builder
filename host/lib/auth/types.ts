export type DashboardSession = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
};

export type StrapiUser = {
  id: number;
  documentId?: string;
  username: string;
  email: string;
};

export type AuthResult = {
  session: DashboardSession;
  user: StrapiUser;
};

export type AcceptInvitationInput = {
  token: string;
  password: string;
  passwordConfirmation: string;
  username?: string;
};

export type LoginSearchParams = {
  returnTo?: string;
};

export type InviteSearchParams = {
  token?: string;
};
