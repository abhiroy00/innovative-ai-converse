import {hash} from './common.js'
export async function vault(e,d){
 if(!/^[a-f0-9]{64}$/.test(d.slot)||!/^[a-f0-9]{64}$/.test(d.owner))return null
 const owner=await hash(d.owner),now=Date.now()
 const q=(s,...a)=>e.DB.prepare(s).bind(...a)
 const valid=await q('SELECT 1 FROM qr_restore JOIN qr_links USING(slot) WHERE slot=? AND device IS NOT NULL AND expires=0',d.slot).first()
 if(!valid)return null
 if(d.op==='claim'){
  const r=await q('INSERT INTO runner_vault(slot,owner,until_ms) VALUES(?,?,?) ON CONFLICT(slot) DO UPDATE SET owner=excluded.owner,until_ms=excluded.until_ms WHERE owner=excluded.owner OR until_ms<? RETURNING blob,version',d.slot,owner,now+90000,now).first()
  return r||{busy:true}
 }
 if(d.op==='release')return {released:!!await q('UPDATE runner_vault SET until_ms=0,owner=NULL WHERE slot=? AND owner=? RETURNING slot',d.slot,owner).first()}
 if(d.op==='renew')return {ok:!!await q('UPDATE runner_vault SET until_ms=? WHERE slot=? AND owner=? AND until_ms>? RETURNING slot',now+90000,d.slot,owner,now).first()}
 if(d.op==='save'&&Number.isSafeInteger(d.version)&&typeof d.blob==='string'&&d.blob.length<=1300000&&/^[a-zA-Z0-9+/=]+$/.test(d.blob)){
  return await q('UPDATE runner_vault SET blob=?,version=version+1 WHERE slot=? AND owner=? AND until_ms>? AND version=? RETURNING version',d.blob,d.slot,owner,now,d.version).first()||{conflict:true}
 }
 return null
}
