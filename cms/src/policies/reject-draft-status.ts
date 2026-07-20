import type { Core } from '@strapi/strapi';

export default async (policyContext: Core.PolicyContext) => {
  const ctx = policyContext.request.ctx;
  const requestedStatus = ctx.query?.status;
  const requestsDraft =
    requestedStatus === 'draft' ||
    (Array.isArray(requestedStatus) && requestedStatus.includes('draft'));

  if (!ctx.state.user && requestsDraft) {
    ctx.notFound();
    ctx.throw(404);
  }

  return true;
};
