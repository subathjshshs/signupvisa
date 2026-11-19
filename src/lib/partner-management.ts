import { PartnerError, type PartnerEnv } from './partner-admin';
import { partnerFields, logoBytes, getPartner } from './partners';
export async function managePartner(form: FormData, bindings: PartnerEnv, draftOnly = false) {
  if (!bindings.DB || !bindings.PARTNER_LOGOS) throw new PartnerError(503,'Logo storage has not been configured.');
  const action = String(form.get('action') || 'save');
  if (draftOnly && (action !== 'save' || form.get('published') === '1')) {
    throw new PartnerError(403,'Staff can save hidden institutions. Publishing or removal requires a master admin.');
  }
  const id = String(form.get('id') || '');
  const recordId = id || crypto.randomUUID();
  const existing = id ? await getPartner(bindings,id) : null;
  if (draftOnly && existing?.published === 1) throw new PartnerError(403,'Published institutions require a master admin.');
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
    const previousTime = existing ? Date.parse(existing.updated_at) : 0;
    const now = new Date(Math.max(Date.now(), (previousTime || 0) + 1)).toISOString();
    try {
      if (existing) {
        const result = await bindings.DB.prepare('UPDATE partner_institutions SET name=?, country=?, website=?, logo_key=?, logo_type=?, published=?, sort_order=?, updated_at=? WHERE id=? AND updated_at=? AND published=?').bind(fields.name,fields.country,fields.website,logoKey,logoType,fields.published,fields.sort_order,now,id,existing.updated_at,existing.published).run();
        if (result.meta?.changes === 0) throw new PartnerError(409,'This institution changed while you were editing. Reload it and try again.');
      }
      else await bindings.DB.prepare('INSERT INTO partner_institutions (id,name,country,website,logo_key,logo_type,published,sort_order,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(recordId,fields.name,fields.country,fields.website,logoKey,logoType,fields.published,fields.sort_order,now).run();
    } catch (error) { if(newKey)try{await bindings.PARTNER_LOGOS.delete(newKey);}catch{} throw error; }
    if (newKey && existing) try { await bindings.PARTNER_LOGOS.delete(existing.logo_key); } catch { console.error('Partner logo cleanup failed'); }
  } else throw new PartnerError(400,'Unknown action.');
  return recordId;
}
