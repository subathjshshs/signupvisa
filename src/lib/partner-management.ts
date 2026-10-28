import { PartnerError, type PartnerEnv } from './partner-admin';
import { partnerFields, logoBytes, getPartner } from './partners';
export async function managePartner(form: FormData, bindings: PartnerEnv) {
  if (!bindings.DB || !bindings.PARTNER_LOGOS) throw new PartnerError(503,'Logo storage has not been configured.');
  const action = String(form.get('action') || 'save');
  const id = String(form.get('id') || '');
  const existing = id ? await getPartner(bindings,id) : null;
  if (id && !existing) throw new PartnerError(404,'Institution not found.');
  if (action === 'delete') {
    if (!existing) throw new PartnerError(400,'Select an institution to delete.');
    if (form.get('confirm_delete') !== '1') throw new PartnerError(400,'Confirm removal before deleting this institution.');
    await bindings.DB.prepare('DELETE FROM partner_institutions WHERE id = ?').bind(id).run();
    // Unreferenced objects are kept private; removal is best-effort after the record is gone.
    try { await bindings.PARTNER_LOGOS.delete(existing.logo_key); } catch { console.error('Partner logo cleanup failed'); }
  } else if (action === 'visibility') {
    if (!existing) throw new PartnerError(400,'Select an institution to update.');
    await bindings.DB.prepare('UPDATE partner_institutions SET published = ?, updated_at = ? WHERE id = ?').bind(form.get('published')==='1'?1:0,new Date().toISOString(),id).run();
  } else if (action === 'save') {
    const fields = partnerFields(form);
    const file = form.get('logo');
    let logoKey = existing?.logo_key, logoType = existing?.logo_type;
    let newKey: string | undefined;
    if (file instanceof File && file.size) {
      const logo = await logoBytes(file); newKey = `institutions/${crypto.randomUUID()}`;
      await bindings.PARTNER_LOGOS.put(newKey,logo.bytes,{httpMetadata:{contentType:logo.type}});
      logoKey = newKey; logoType = logo.type;
    }
    if (!logoKey || !logoType) throw new PartnerError(400,'Upload an institution logo.');
    try {
      if (existing) await bindings.DB.prepare('UPDATE partner_institutions SET name=?, country=?, website=?, logo_key=?, logo_type=?, published=?, sort_order=?, updated_at=? WHERE id=?').bind(fields.name,fields.country,fields.website,logoKey,logoType,fields.published,fields.sort_order,new Date().toISOString(),id).run();
      else await bindings.DB.prepare('INSERT INTO partner_institutions (id,name,country,website,logo_key,logo_type,published,sort_order,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),fields.name,fields.country,fields.website,logoKey,logoType,fields.published,fields.sort_order,new Date().toISOString()).run();
    } catch (error) { if(newKey)try{await bindings.PARTNER_LOGOS.delete(newKey);}catch{} throw error; }
    if (newKey && existing) try { await bindings.PARTNER_LOGOS.delete(existing.logo_key); } catch { console.error('Partner logo cleanup failed'); }
  } else throw new PartnerError(400,'Unknown action.');
}
