import { recordAdminActivity } from '../../../lib/admin-activity';
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireAdminAccount, requireSameOrigin, adminFailure, PartnerError, type PartnerEnv } from '../../../lib/partner-admin';
import { boundedForm } from '../../../lib/partners';
import { managePartner } from '../../../lib/partner-management';
export const POST: APIRoute = async ({request}) => {
  const bindings = env as PartnerEnv;
  try {
    const account = await requireAdminAccount(request,bindings); requireSameOrigin(request);
    if (!bindings.DB || !bindings.PARTNER_LOGOS) throw new PartnerError(503,'Logo storage has not been configured.');
    const form = await boundedForm(request);
    const id = await managePartner(form,bindings,account.role==='staff');
    await recordAdminActivity(bindings, account, 'institution.' + String(form.get('action') || 'save'), id);
    return new Response(null,{status:303,headers:{Location:'/admin/partners/?saved=1','Cache-Control':'no-store'}});
  } catch (error) { return adminFailure(error); }
};
