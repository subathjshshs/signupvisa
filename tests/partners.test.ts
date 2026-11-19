import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,SignJWT,createLocalJWKSet} from 'jose';
import {adminSettings,validateAdminToken,requirePartnerAdmin,requireSameOrigin} from '../src/lib/partner-admin';
import {partnerFields,logoBytes,boundedForm,MAX_FORM_BYTES,servePartnerLogo,listPartners} from '../src/lib/partners';
import {managePartner} from '../src/lib/partner-management';
const settings={PARTNER_ADMIN_ACCESS_DOMAIN:'signup-test.cloudflareaccess.com',PARTNER_ADMIN_ACCESS_AUD:'staff-audience',PARTNER_ADMIN_EMAILS:'owner@example.com'};
const {privateKey,publicKey}=await generateKeyPair('RS256');
const jwk={...await exportJWK(publicKey),kid:'test',alg:'RS256'};const keys=createLocalJWKSet({keys:[jwk]});
async function token(overrides:Record<string,unknown>={}){return new SignJWT({email:'owner@example.com',...overrides}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://signup-test.cloudflareaccess.com').setAudience('staff-audience').setSubject('owner').setExpirationTime('5m').sign(privateKey);}
test('administration fails closed without configuration or a signed session',async()=>{assert.throws(()=>adminSettings({}));await assert.rejects(requirePartnerAdmin(new Request('https://signupvisa.com/admin/partners/'),settings));});
test('accepts a signed Access application token for an explicitly allowed email',async()=>{assert.equal(await validateAdminToken(await token(),settings,keys),'owner@example.com');});
test('rejects wrong audience, issuer, expired, future and unapproved identities',async()=>{
 for(const t of [await token({email:'stranger@example.com'}),await new SignJWT({email:'owner@example.com'}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://wrong.cloudflareaccess.com').setAudience('staff-audience').setSubject('owner').setExpirationTime('5m').sign(privateKey),await new SignJWT({email:'owner@example.com'}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://signup-test.cloudflareaccess.com').setAudience('other').setSubject('owner').setExpirationTime('5m').sign(privateKey),await new SignJWT({email:'owner@example.com'}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://signup-test.cloudflareaccess.com').setAudience('staff-audience').setSubject('owner').setExpirationTime(Math.floor(Date.now()/1000)-60).sign(privateKey),await new SignJWT({email:'owner@example.com'}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://signup-test.cloudflareaccess.com').setAudience('staff-audience').setSubject('owner').setNotBefore('10m').setExpirationTime('20m').sign(privateKey)]) await assert.rejects(validateAdminToken(t,settings,keys));
 const valid=await token();const parts=valid.split('.');parts[1]=Buffer.from(JSON.stringify({email:'owner@example.com',exp:9999999999})).toString('base64url');await assert.rejects(validateAdminToken(parts.join('.'),settings,keys));
});
test('requires a same-origin form submission',()=>{for(const origin of ['https://evil.example','null',''])assert.throws(()=>requireSameOrigin(new Request('https://signupvisa.com/admin/partners/manage/',{headers:{Origin:origin}})));requireSameOrigin(new Request('https://signupvisa.com/admin/partners/manage/',{headers:{Origin:'https://signupvisa.com'}}));});
function form(){const f=new FormData();for(const [k,v] of Object.entries({name:'University Example',country:'Cyprus',website:'https://example.edu',sort_order:'0'}))f.set(k,v);return f;}
test('normalises institutions and rejects executable URLs, login details and invalid order',()=>{const f=form();assert.equal(partnerFields(f).published,0);f.set('published','1');assert.equal(partnerFields(f).published,1);for(const url of ['javascript:alert(1)','http://example.edu','https://user:pass@example.edu']){f.set('website',url);assert.throws(()=>partnerFields(f));}f.set('website','https://example.edu');f.set('sort_order','NaN');assert.throws(()=>partnerFields(f));});
const png=new Uint8Array([137,80,78,71,13,10,26,10,0]);
test('accepts supported raster signatures and rejects SVG, mismatched MIME and oversize logos',async()=>{assert.equal((await logoBytes(new File([png],'logo.png',{type:'image/png'}))).type,'image/png');await assert.rejects(logoBytes(new File(['<svg/>'],'logo.svg',{type:'image/svg+xml'})));await assert.rejects(logoBytes(new File([png],'logo.jpg',{type:'image/jpeg'})));await assert.rejects(logoBytes(new File([new Uint8Array(1000001)],'logo.png',{type:'image/png'})));});
test('limits forms by actual streamed bytes, not only content-length',async()=>{await assert.rejects(boundedForm(new Request('https://signupvisa.com/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'x'.repeat(MAX_FORM_BYTES+1)})));const result=await boundedForm(new Request('https://signupvisa.com/',{method:'POST',body:form()}));assert.equal(result.get('name'),'University Example');});
const id='12345678-1234-1234-1234-123456789abc';
function mock(){const rows=new Map<string,any>();const objects=new Map<string,any>();let failWrite=false;
 const db={prepare(sql:string){let args:any[]=[];return {bind(...v:any[]){args=v;return this},async first(){return rows.has(args[0])?{...rows.get(args[0])}:null},async all(){return {results:[...rows.values()].filter(p=>!sql.includes('WHERE published = 1')||p.published===1)}},async run(){if(failWrite)throw Error('database unavailable');if(sql.startsWith('INSERT')){const [id,name,country,website,logo_key,logo_type,published,sort_order,updated_at]=args;rows.set(id,{id,name,country,website,logo_key,logo_type,published,sort_order,updated_at});}else if(sql.startsWith('DELETE'))rows.delete(args[0]);else if(sql.startsWith('UPDATE partner_institutions SET published')){const r=rows.get(args[2]);if(r)Object.assign(r,{published:args[0],updated_at:args[1]});}else{const [name,country,website,logo_key,logo_type,published,sort_order,updated_at,id]=args;Object.assign(rows.get(id),{name,country,website,logo_key,logo_type,published,sort_order,updated_at});}return {success:true};}}}};
 const bucket={async put(key:string,body:any){objects.set(key,body)},async get(key:string){return objects.has(key)?{body:objects.get(key)}:null},async delete(key:string){objects.delete(key)}};
 return {env:{DB:db,PARTNER_LOGOS:bucket} as any,rows,objects,fail:()=>{failWrite=true}};
}
test('create hidden, edit, publish, public logo, hide and delete lifecycle',async()=>{const m=mock();const f=form();f.set('logo',new File([png],'logo.png',{type:'image/png'}));await managePartner(f,m.env);let row=[...m.rows.values()][0];assert.equal((await listPartners(m.env)).length,0);assert.equal((await servePartnerLogo(m.env,row.id)).status,404);assert.equal((await servePartnerLogo(m.env,row.id,true)).status,200);
 const edit=form();edit.set('id',row.id);edit.set('name','Renamed College');edit.set('published','1');await managePartner(edit,m.env);assert.equal((await listPartners(m.env))[0].name,'Renamed College');assert.equal((await servePartnerLogo(m.env,row.id)).status,200);
 const oldKey=[...m.rows.values()][0].logo_key;edit.set('logo',new File([png],'replacement.png',{type:'image/png'}));await managePartner(edit,m.env);assert.notEqual([...m.rows.values()][0].logo_key,oldKey);assert.equal(m.objects.has(oldKey),false);assert.equal(m.objects.size,1);
 const visibility=new FormData();visibility.set('action','visibility');visibility.set('id',row.id);visibility.set('published','0');await managePartner(visibility,m.env);assert.equal((await servePartnerLogo(m.env,row.id)).status,404);
 const removal=new FormData();removal.set('action','delete');removal.set('id',row.id);await assert.rejects(managePartner(removal,m.env));removal.set('confirm_delete','1');await managePartner(removal,m.env);assert.equal(m.rows.size,0);assert.equal(m.objects.size,0);
});
test('database failure removes newly uploaded object; unavailable setup does not mutate',async()=>{const m=mock();m.fail();const f=form();f.set('logo',new File([png],'logo.png',{type:'image/png'}));await assert.rejects(managePartner(f,m.env));assert.equal(m.objects.size,0);await assert.rejects(managePartner(f,{}));});

test('role separation preserves legacy access until a verified master subset is configured',()=>{
 const approved={...settings,PARTNER_ADMIN_EMAILS:'owner@example.com, staff@example.com'};
 assert.deepEqual(adminSettings(approved).masterEmails,['owner@example.com','staff@example.com']);
 const separated=adminSettings({...approved,PARTNER_ADMIN_MASTER_EMAILS:' OWNER@EXAMPLE.COM '});
 assert.deepEqual(separated.masterEmails,['owner@example.com']);
 assert.equal(separated.rolesConfigured,true);
 assert.throws(()=>adminSettings({...approved,PARTNER_ADMIN_MASTER_EMAILS:''}));
 assert.throws(()=>adminSettings({...approved,PARTNER_ADMIN_MASTER_EMAILS:'other@example.com'}));
});
test('staff can add hidden institutions but cannot edit or remove published institutions',async()=>{
 const m=mock();
 const f=form();
 f.set('logo',new File([png],'logo.png',{type:'image/png'}));
 f.set('published','1');
 await assert.rejects(managePartner(f,m.env,true),{status:403});
 assert.equal(m.objects.size,0);
 f.delete('published');
 const id=await managePartner(f,m.env,true);
 assert.equal(m.rows.get(id).published,0);
 const edit=form();
 edit.set('id',id);
 edit.set('name','Updated draft name');
 await managePartner(edit,m.env,true);
 assert.equal(m.rows.get(id).name,'Updated draft name');
 edit.set('published','1');
 await managePartner(edit,m.env);
 edit.delete('published');
 await assert.rejects(managePartner(edit,m.env,true),{status:403});
 edit.set('action','delete');
 await assert.rejects(managePartner(edit,m.env,true),{status:403});
 assert.equal(m.rows.get(id).published,1);
});
